package edu.vt.hokiehub.photo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

/** Decision 16: every photo is decoded and re-encoded, so nothing a phone hides in a file survives. */
public class PhotoProcessorTest {

    final PhotoProcessor processor = new PhotoProcessor();

    static byte[] image(String format, int width, int height, int type) throws IOException {
        BufferedImage img = new BufferedImage(width, height, type);
        Graphics2D g = img.createGraphics();
        g.setColor(new Color(134, 31, 65));
        g.fillRect(0, 0, width / 2, height);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, format, out);
        return out.toByteArray();
    }

    /** A JPEG carrying an EXIF block with a GPS marker, spliced in right after the start marker. */
    public static byte[] jpegWithLocation() throws IOException {
        byte[] jpeg = image("jpg", 800, 600, BufferedImage.TYPE_INT_RGB);
        byte[] payload = "Exif\0\0GPSLatitude 37.2296 N GPSLongitude 80.4139 W".getBytes(StandardCharsets.ISO_8859_1);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(jpeg, 0, 2); // SOI
        out.write(0xFF);
        out.write(0xE1); // APP1
        int length = payload.length + 2;
        out.write(length >> 8);
        out.write(length & 0xFF);
        out.write(payload);
        out.write(jpeg, 2, jpeg.length - 2);
        return out.toByteArray();
    }

    static boolean contains(byte[] haystack, String needle) {
        return new String(haystack, StandardCharsets.ISO_8859_1).contains(needle);
    }

    @Test
    void locationHiddenInThePhotoIsGone() throws Exception {
        byte[] original = jpegWithLocation();
        assertThat(contains(original, "GPSLatitude")).isTrue();

        PhotoProcessor.Processed result = processor.process(original);

        assertThat(contains(result.jpeg(), "GPSLatitude")).isFalse();
        assertThat(contains(result.jpeg(), "Exif")).isFalse();
        assertThat(ImageIO.read(new ByteArrayInputStream(result.jpeg()))).isNotNull();
    }

    @Test
    void aBigPhotoIsShrunkToSixteenHundredOnTheLongSide() throws Exception {
        PhotoProcessor.Processed result = processor.process(image("jpg", 3200, 2000, BufferedImage.TYPE_INT_RGB));
        assertThat(result.width()).isEqualTo(1600);
        assertThat(result.height()).isEqualTo(1000);
        BufferedImage stored = ImageIO.read(new ByteArrayInputStream(result.jpeg()));
        assertThat(stored.getWidth()).isEqualTo(1600);
    }

    @Test
    void aSmallPhotoKeepsItsSize() throws Exception {
        PhotoProcessor.Processed result = processor.process(image("jpg", 900, 1200, BufferedImage.TYPE_INT_RGB));
        assertThat(result.width()).isEqualTo(900);
        assertThat(result.height()).isEqualTo(1200);
    }

    @Test
    void aTransparentPngBecomesAJpegOnWhite() throws Exception {
        PhotoProcessor.Processed result = processor.process(image("png", 400, 400, BufferedImage.TYPE_INT_ARGB));
        BufferedImage stored = ImageIO.read(new ByteArrayInputStream(result.jpeg()));
        assertThat(stored.getRGB(399, 0) & 0xFFFFFF).isGreaterThan(0xF0F0F0); // the transparent half is white
    }

    /** A 24 MP phone photo is decoded straight to a smaller size, never at full size. */
    @Test
    void aTwentyFourMegapixelPhotoIsAcceptedAndShrunk() throws Exception {
        PhotoProcessor.Processed result = processor.process(image("jpg", 6000, 4000, BufferedImage.TYPE_INT_RGB));
        assertThat(result.width()).isEqualTo(1600);
        assertThat(result.height()).isEqualTo(1067);
    }

    /** Small file, huge canvas: a flat 7000 x 5700 image fits in a few MB but would decode to hundreds. */
    @Test
    void aFlatColourGiantThatFitsInFiveMegabytesIsStillRefused() throws Exception {
        byte[] giant = image("png", 7000, 5700, BufferedImage.TYPE_INT_RGB);
        assertThat(giant.length).isLessThan(5 * 1024 * 1024);
        assertThatThrownBy(() -> processor.process(giant)).isInstanceOf(PhotoProcessor.NotAPhoto.class).hasMessageContaining("too large");
    }

    @Test
    void somethingThatIsNotAPhotoIsRefused() {
        byte[] text = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> processor.process(text)).isInstanceOf(PhotoProcessor.NotAPhoto.class);
    }

    @Test
    void aGifIsRefusedEvenThoughJavaCouldReadIt() throws Exception {
        byte[] gif = image("gif", 50, 50, BufferedImage.TYPE_INT_RGB);
        assertThatThrownBy(() -> processor.process(gif)).isInstanceOf(PhotoProcessor.NotAPhoto.class);
    }

    @Test
    void aTinyThumbnailIsRefused() throws Exception {
        byte[] tiny = image("jpg", 120, 90, BufferedImage.TYPE_INT_RGB);
        assertThatThrownBy(() -> processor.process(tiny)).isInstanceOf(PhotoProcessor.NotAPhoto.class);
    }

    /**
     * A decompression bomb: a few bytes that claim to be 30,000 x 30,000 pixels (3.6 GB once decoded).
     * The size is read from the header and refused before anything is decoded.
     */
    @Test
    void aFileClaimingAbsurdDimensionsIsRefusedBeforeDecoding() throws Exception {
        assertThatThrownBy(() -> processor.process(pngHeaderClaiming(30_000, 30_000)))
                .isInstanceOf(PhotoProcessor.NotAPhoto.class)
                .hasMessageContaining("too large");
    }

    static byte[] pngHeaderClaiming(int width, int height) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        DataOutputStream out = new DataOutputStream(bytes);
        out.write(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'});
        ByteArrayOutputStream ihdr = new ByteArrayOutputStream();
        DataOutputStream h = new DataOutputStream(ihdr);
        h.writeBytes("IHDR");
        h.writeInt(width);
        h.writeInt(height);
        h.write(new byte[] {8, 2, 0, 0, 0}); // 8-bit RGB
        byte[] chunk = ihdr.toByteArray();
        out.writeInt(13);
        out.write(chunk);
        CRC32 crc = new CRC32();
        crc.update(chunk);
        out.writeInt((int) crc.getValue());
        return bytes.toByteArray();
    }
}
