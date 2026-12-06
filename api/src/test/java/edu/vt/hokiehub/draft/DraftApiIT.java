package edu.vt.hokiehub.draft;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import edu.vt.hokiehub.photo.PhotoProcessorTest;
import edu.vt.hokiehub.support.ApiIT;
import edu.vt.hokiehub.support.FakeGemini;
import edu.vt.hokiehub.support.TestTokens;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Decisions 17 and 18: a photo in, a suggested Market listing out. Gemini is a local fake here, never the real API. */
@ApiIT
class DraftApiIT {

    static final String FRIDGE = """
            {"sellable":true,"title":"Mini fridge, 3.1 cu ft","category":"KITCHEN","condition":"GOOD",
             "description":"Black compact fridge with a small freezer shelf.","lowDollars":40,"highDollars":60,
             "priceReason":"Used ones sell for about half of retail."}""";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired StringRedisTemplate redis;

    String alice;

    @BeforeEach
    void setUp() {
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
        alice = TestTokens.member(UUID.randomUUID(), "alice" + UUID.randomUUID().toString().substring(0, 5) + "@vt.edu");
        FakeGemini.answers(FRIDGE);
    }

    static MockMultipartFile photo() throws Exception {
        return new MockMultipartFile("file", "IMG_0042.jpg", "image/jpeg", PhotoProcessorTest.jpegWithLocation());
    }

    ResultActions draft(String token, MockMultipartFile file) throws Exception {
        var request = multipart("/api/drafts").file(file);
        if (token != null) request.header("Authorization", "Bearer " + token);
        return mvc.perform(request);
    }

    @Test
    void aPhotoBecomesASuggestedListing() throws Exception {
        draft(alice, photo()).andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Mini fridge, 3.1 cu ft"))
                .andExpect(jsonPath("$.category").value("KITCHEN"))
                .andExpect(jsonPath("$.condition").value("GOOD"))
                .andExpect(jsonPath("$.body").value("Black compact fridge with a small freezer shelf."))
                .andExpect(jsonPath("$.priceLowCents").value(4000))
                .andExpect(jsonPath("$.priceHighCents").value(6000))
                .andExpect(jsonPath("$.priceReason").value("Used ones sell for about half of retail."));
    }

    /** What leaves HokieHub: the rebuilt JPEG (no location), our model, a JSON schema for the answer, low thinking. */
    @Test
    void onlyTheCleanedPhotoIsSentToGemini() throws Exception {
        draft(alice, photo()).andExpect(status().isOk());

        List<FakeGemini.Request> sent = FakeGemini.requests();
        assertThat(sent).hasSize(1);
        FakeGemini.Request r = sent.getFirst();
        assertThat(r.path()).isEqualTo("/v1beta/models/gemini-3.8-flash:generateContent"); // where structured output lives
        assertThat(r.header("x-goog-api-key")).isEqualTo("test-key-not-real");
        assertThat((String) JsonPath.read(r.body(), "$.generationConfig.responseMimeType")).isEqualTo("application/json");
        List<String> categories = JsonPath.read(r.body(), "$.generationConfig.responseJsonSchema.properties.category.enum");
        assertThat(categories).contains("KITCHEN", "SERVICES", "OTHER");
        assertThat(r.body()).doesNotContain("IMG_0042");

        List<String> images = JsonPath.read(r.body(), "$.contents[0].parts[*].inlineData.data");
        assertThat(images).hasSize(1);
        byte[] jpeg = Base64.getDecoder().decode(images.getFirst());
        assertThat(jpeg[0] & 0xFF).isEqualTo(0xFF);
        assertThat(jpeg[1] & 0xFF).isEqualTo(0xD8);
        assertThat(new String(jpeg, StandardCharsets.ISO_8859_1)).doesNotContain("GPSLatitude").doesNotContain("Exif");
    }

    @Test
    void aPhotoOfSomethingNotForSaleAsksTheStudentToFillItIn() throws Exception {
        FakeGemini.answers("""
                {"sellable":false,"title":"","category":"OTHER","condition":"GOOD","description":"","lowDollars":0,"highDollars":0,"priceReason":""}""");
        draft(alice, photo()).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.errors.file").exists());
    }

    @Test
    void aPhotoBlockedBySafetyFiltersAsksTheStudentToFillItIn() throws Exception {
        FakeGemini.blocks();
        draft(alice, photo()).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.errors.file").exists());
        FakeGemini.stopsForSafety();
        draft(alice, photo()).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.errors.file").exists());
    }

    @Test
    void anAnswerThatIsNotTheAgreedShapeIsTreatedAsNoDraft() throws Exception {
        FakeGemini.answers("Sure! This looks like a fridge.");
        draft(alice, photo()).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.errors.file").exists());
    }

    @Test
    void whenGeminiIsDownTheStudentIsToldToFillItIn() throws Exception {
        FakeGemini.fails(500);
        draft(alice, photo()).andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.detail").exists());
        FakeGemini.fails(400); // a wrong model name or a bad key is our fault, not the student's: same answer, and logged
        draft(alice, photo()).andExpect(status().isServiceUnavailable());
    }

    @Test
    void signedOutIsRefused() throws Exception {
        draft(null, photo()).andExpect(status().isUnauthorized());
        assertThat(FakeGemini.requests()).isEmpty();
    }

    @Test
    void aPausedStudentCannotDraft() throws Exception {
        String id = JsonPath.read(mvc.perform(get("/api/me").header("Authorization", "Bearer " + alice)).andReturn().getResponse().getContentAsString(), "$.id");
        jdbc.update("update members set restricted_at = now() where id = ?::uuid", id);
        draft(alice, photo()).andExpect(status().isForbidden());
        assertThat(FakeGemini.requests()).isEmpty();
    }

    @Test
    void aFileThatIsNotAPhotoIsRefusedBeforeAnythingIsSent() throws Exception {
        draft(alice, new MockMultipartFile("file", "x.jpg", "image/jpeg", "<script>".getBytes(StandardCharsets.UTF_8)))
                .andExpect(status().isUnprocessableContent());
        assertThat(FakeGemini.requests()).isEmpty();
    }

    @Test
    void fifteenDraftsADayIsTheMost() throws Exception {
        for (int i = 0; i < DraftService.PER_STUDENT_PER_DAY; i++) {
            draft(alice, photo()).andExpect(status().isOk());
        }
        draft(alice, photo()).andExpect(status().isTooManyRequests());
        assertThat(FakeGemini.requests()).hasSize(DraftService.PER_STUDENT_PER_DAY);
    }

    @Test
    void theAppIsToldDraftingIsOn() throws Exception {
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + alice)).andExpect(jsonPath("$.drafting").value(true));
    }
}
