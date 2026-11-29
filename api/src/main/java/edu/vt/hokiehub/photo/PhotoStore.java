package edu.vt.hokiehub.photo;

import java.net.URI;
import java.util.Collection;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/**
 * Photos in any S3-compatible store: Supabase Storage live, S3Mock locally and in tests. Only
 * this class talks to storage, and only with the server-side keys; students read photos from the
 * bucket's public URL and never write to it.
 */
@Component
public class PhotoStore {

    private static final Logger log = LoggerFactory.getLogger(PhotoStore.class);

    private final S3Client s3;
    private final String bucket;
    private final String publicBaseUrl;

    public PhotoStore(
            @Value("${hokiehub.photos.endpoint}") String endpoint,
            @Value("${hokiehub.photos.region}") String region,
            @Value("${hokiehub.photos.access-key}") String accessKey,
            @Value("${hokiehub.photos.secret-key}") String secretKey,
            @Value("${hokiehub.photos.bucket}") String bucket,
            @Value("${hokiehub.photos.public-base-url}") String publicBaseUrl) {
        this.s3 = S3Client.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
                .forcePathStyle(true)
                // Newer AWS SDKs add checksum headers that S3-compatible stores do not all accept.
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .build();
        this.bucket = bucket;
        this.publicBaseUrl = publicBaseUrl.endsWith("/") ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1) : publicBaseUrl;
    }

    public String urlOf(String key) {
        return publicBaseUrl + "/" + key;
    }

    /** Keys are random, so a photo's URL can be cached forever. */
    public void put(String key, byte[] jpeg) {
        s3.putObject(b -> b.bucket(bucket).key(key).contentType("image/jpeg").cacheControl("public, max-age=31536000, immutable"),
                RequestBody.fromBytes(jpeg));
    }

    /** Best effort: an orphaned file is harmless (its key is random and unlisted); a failed request is not. */
    public void deleteQuietly(String key) {
        try {
            s3.deleteObject(b -> b.bucket(bucket).key(key));
        } catch (RuntimeException e) {
            log.warn("Could not delete photo {} from storage; it is orphaned", key, e);
        }
    }

    /** Deletes once the database change is committed, so a rolled-back delete never loses a photo. */
    public void deleteAfterCommit(Collection<String> keys) {
        if (keys.isEmpty()) return;
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            keys.forEach(this::deleteQuietly);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                keys.forEach(PhotoStore.this::deleteQuietly);
            }
        });
    }
}
