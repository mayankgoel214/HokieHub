package edu.vt.hokiehub.photo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import edu.vt.hokiehub.support.ApiIT;
import edu.vt.hokiehub.support.TestTokens;
import java.awt.image.BufferedImage;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Decision 16: photos go through the API, into S3-compatible storage (S3Mock here, Supabase Storage live). */
@ApiIT
class PhotoApiIT {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired StringRedisTemplate redis;

    final HttpClient http = HttpClient.newHttpClient();
    String alice, bob, listing;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.execute("truncate listings cascade");
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
        alice = TestTokens.member(UUID.randomUUID(), "alice" + UUID.randomUUID().toString().substring(0, 5) + "@vt.edu");
        bob = TestTokens.member(UUID.randomUUID(), "bob" + UUID.randomUUID().toString().substring(0, 5) + "@vt.edu");
        listing = JsonPath.read(mvc.perform(post("/api/listings").header("Authorization", "Bearer " + alice)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"ITEM\",\"title\":\"Mini fridge\",\"priceCents\":4000,\"category\":\"KITCHEN\",\"condition\":\"GOOD\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    static MockMultipartFile photo() throws Exception {
        return new MockMultipartFile("file", "IMG_0042.jpg", "image/jpeg", PhotoProcessorTest.jpegWithLocation());
    }

    ResultActions upload(String token, String listingId, MockMultipartFile file) throws Exception {
        return mvc.perform(multipart("/api/listings/" + listingId + "/photos").file(file).header("Authorization", "Bearer " + token));
    }

    String uploadedUrl() throws Exception {
        return JsonPath.read(upload(alice, listing, photo()).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.url");
    }

    HttpResponse<byte[]> fetch(String url) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create(url)).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    @Test
    void theOwnerAddsAPhotoAndEveryoneSeesItWithoutTheLocation() throws Exception {
        String url = uploadedUrl();

        mvc.perform(get("/api/public/listings/" + listing))
                .andExpect(jsonPath("$.photos.length()").value(1))
                .andExpect(jsonPath("$.photos[0].url").value(url))
                .andExpect(jsonPath("$.photos[0].width").value(800))
                .andExpect(jsonPath("$.photos[0].height").value(600));
        mvc.perform(get("/api/public/listings")).andExpect(jsonPath("$[0].photos[0].url").value(url));

        HttpResponse<byte[]> stored = fetch(url);
        assertThat(stored.statusCode()).isEqualTo(200);
        String bytes = new String(stored.body(), StandardCharsets.ISO_8859_1);
        assertThat(bytes).doesNotContain("GPSLatitude");
        assertThat(url).doesNotContain("IMG_0042"); // the file name a phone chose is not kept either
    }

    @Test
    void onlyTheOwnerAddsOrRemovesPhotos() throws Exception {
        upload(bob, listing, photo()).andExpect(status().isForbidden());
        mvc.perform(multipart("/api/listings/" + listing + "/photos").file(photo())).andExpect(status().isUnauthorized());

        String url = uploadedUrl();
        String photoId = JsonPath.read(mvc.perform(get("/api/public/listings/" + listing)).andReturn().getResponse().getContentAsString(), "$.photos[0].id");
        mvc.perform(delete("/api/listings/" + listing + "/photos/" + photoId).header("Authorization", "Bearer " + bob))
                .andExpect(status().isForbidden());
        assertThat(fetch(url).statusCode()).isEqualTo(200);
    }

    @Test
    void removingAPhotoDeletesItFromStorageToo() throws Exception {
        String url = uploadedUrl();
        String photoId = JsonPath.read(mvc.perform(get("/api/public/listings/" + listing)).andReturn().getResponse().getContentAsString(), "$.photos[0].id");

        mvc.perform(delete("/api/listings/" + listing + "/photos/" + photoId).header("Authorization", "Bearer " + alice))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(jsonPath("$.photos.length()").value(0));
        assertThat(fetch(url).statusCode()).isEqualTo(404);
    }

    @Test
    void deletingTheListingDeletesItsPhotos() throws Exception {
        String url = uploadedUrl();
        mvc.perform(delete("/api/listings/" + listing).header("Authorization", "Bearer " + alice)).andExpect(status().isNoContent());
        assertThat(fetch(url).statusCode()).isEqualTo(404);
    }

    @Test
    void sixPhotosIsTheMost() throws Exception {
        for (int i = 0; i < 6; i++) {
            upload(alice, listing, photo()).andExpect(status().isCreated());
        }
        upload(alice, listing, photo()).andExpect(status().isConflict());
    }

    @Test
    void photosKeepTheOrderTheyWereAddedIn() throws Exception {
        String first = uploadedUrl();
        String second = uploadedUrl();
        mvc.perform(get("/api/public/listings/" + listing))
                .andExpect(jsonPath("$.photos[0].url").value(first))
                .andExpect(jsonPath("$.photos[1].url").value(second));
    }

    @Test
    void aFileThatIsNotAPhotoIsRefusedAndNothingIsStored() throws Exception {
        upload(alice, listing, new MockMultipartFile("file", "x.jpg", "image/jpeg", "<script>".getBytes(StandardCharsets.UTF_8)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors.file").exists());
        upload(alice, listing, new MockMultipartFile("file", "bomb.png", "image/png", PhotoProcessorTest.pngHeaderClaiming(30_000, 30_000)))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(get("/api/public/listings/" + listing)).andExpect(jsonPath("$.photos.length()").value(0));
    }

    @Test
    void aFileOverFiveMegabytesIsRefused() throws Exception {
        byte[] big = PhotoProcessorTest.image("png", 3000, 3000, BufferedImage.TYPE_INT_RGB);
        byte[] padded = java.util.Arrays.copyOf(big, 6 * 1024 * 1024);
        upload(alice, listing, new MockMultipartFile("file", "big.png", "image/png", padded)).andExpect(status().isPayloadTooLarge());
    }

    @Test
    void aClosedListingTakesNoNewPhotos() throws Exception {
        mvc.perform(patch("/api/listings/" + listing + "/status").header("Authorization", "Bearer " + alice)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CLOSED\"}")).andExpect(status().isOk());
        upload(alice, listing, photo()).andExpect(status().isConflict());
    }

    @Test
    void aPausedStudentAddsNoPhotos() throws Exception {
        String id = JsonPath.read(mvc.perform(get("/api/me").header("Authorization", "Bearer " + alice)).andReturn().getResponse().getContentAsString(), "$.id");
        jdbc.update("update members set restricted_at = now() where id = ?::uuid", id);
        upload(alice, listing, photo()).andExpect(status().isForbidden());
    }

    /** Evidence stays as reported: while a listing is held for review, its photos cannot be swapped. */
    @Test
    void aHeldListingsPhotosAreFrozen() throws Exception {
        uploadedUrl();
        String photoId = JsonPath.read(mvc.perform(get("/api/listings/mine").header("Authorization", "Bearer " + alice)).andReturn().getResponse().getContentAsString(), "$[0].photos[0].id");
        jdbc.update("update listings set held_at = now() where id = ?::uuid", listing);
        upload(alice, listing, photo()).andExpect(status().isConflict());
        mvc.perform(delete("/api/listings/" + listing + "/photos/" + photoId).header("Authorization", "Bearer " + alice))
                .andExpect(status().isConflict());
    }

    @Test
    void anUnknownListingIs404() throws Exception {
        upload(alice, UUID.randomUUID().toString(), photo()).andExpect(status().isNotFound());
    }
}
