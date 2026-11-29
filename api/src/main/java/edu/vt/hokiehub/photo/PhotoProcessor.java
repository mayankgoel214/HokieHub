package edu.vt.hokiehub.photo;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import org.springframework.stereotype.Component;

/**
 * Every photo is decoded and drawn into a fresh image, then encoded as a new JPEG (decision 16).
 * Nothing from the original file survives except the pixels: no EXIF, no GPS location, no camera
 * serial, no hidden payload. The size is read from the header and checked before any decoding,
 * so a small file that claims to be enormous (a decompression bomb) costs nothing, and large photos
 * are decoded at a reduced size. PhotoService also lets only two decodes run at once.
 */
@Component
public class PhotoProcessor {

    static final int LONG_SIDE = 1600;
    static final int MIN_SIDE = 200;
    static final int MAX_SIDE = 12_000;
    /** 24 MP covers every phone's default photo. The phone sends 1600 px anyway; only raw API calls come near this. */
    static final long MAX_PIXELS = 24_000_000L;
    static final float QUALITY = 0.85f;
    private static final Set<String> FORMATS = Set.of("jpeg", "png");

    public record Processed(byte[] jpeg, int width, int height) {}

    /** The message is shown to the student, so it says what to do. */
    public static class NotAPhoto extends Exception {
        NotAPhoto(String message) {
            super(message);
        }
    }

    public Processed process(byte[] bytes) throws NotAPhoto {
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            Iterator<ImageReader> readers = in == null ? null : ImageIO.getImageReaders(in);
            if (readers == null || !readers.hasNext()) {
                throw new NotAPhoto("That file is not a photo. Choose a JPEG or PNG.");
            }
            ImageReader reader = readers.next();
            try {
                if (!FORMATS.contains(reader.getFormatName().toLowerCase(Locale.ROOT))) {
                    throw new NotAPhoto("Choose a JPEG or PNG photo.");
                }
                reader.setInput(in, true, true); // ignore metadata: it is never read, let alone kept
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width > MAX_SIDE || height > MAX_SIDE || (long) width * height > MAX_PIXELS) {
                    throw new NotAPhoto("That photo is too large. Choose one under 24 megapixels.");
                }
                if (width < MIN_SIDE || height < MIN_SIDE) {
                    throw new NotAPhoto("That photo is too small to see. Choose one at least 200 pixels wide.");
                }
                // Decode only every nth pixel, so a 6000 px photo is never held in memory at full size.
                // The result stays at least twice the target, so the final resize still looks smooth.
                int step = Math.max(1, Math.max(width, height) / (LONG_SIDE * 2));
                ImageReadParam param = reader.getDefaultReadParam();
                param.setSourceSubsampling(step, step, 0, 0);
                return encode(fit(reader.read(0, param)));
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException e) {
            // A corrupt file, a CMYK JPEG Java cannot read, a truncated upload: all the same to a student.
            throw new NotAPhoto("That photo could not be read. Try another, or take a screenshot of it.");
        }
    }

    /** Scaled so the long side is at most 1600, drawn onto white (transparent PNGs have no black background). */
    private static BufferedImage fit(BufferedImage source) {
        double scale = Math.min(1.0, (double) LONG_SIDE / Math.max(source.getWidth(), source.getHeight()));
        int width = Math.max(1, (int) Math.round(source.getWidth() * scale));
        int height = Math.max(1, (int) Math.round(source.getHeight() * scale));
        BufferedImage current = source;
        // Halve in steps first: one big bicubic jump from 4000 to 1600 pixels looks jagged.
        while (current.getWidth() / 2 >= width && current.getHeight() / 2 >= height) {
            current = draw(current, current.getWidth() / 2, current.getHeight() / 2);
        }
        return draw(current, width, height);
    }

    private static BufferedImage draw(BufferedImage source, int width, int height) {
        BufferedImage target = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = target.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, width, height);
            g.drawImage(source, 0, 0, width, height, null);
        } finally {
            g.dispose();
        }
        return target;
    }

    private static Processed encode(BufferedImage image) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (MemoryCacheImageOutputStream out = new MemoryCacheImageOutputStream(bytes)) {
            writer.setOutput(out);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(QUALITY);
            writer.write(null, new IIOImage(image, null, null), param); // no metadata passed in, none written
        } finally {
            writer.dispose();
        }
        return new Processed(bytes.toByteArray(), image.getWidth(), image.getHeight());
    }
}
