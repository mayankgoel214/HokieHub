package edu.vt.hokiehub.listing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

/** Read side of a listing photo. PhotoService writes the rows with SQL; JPA only ever reads them. */
@Entity
@Immutable
@Table(name = "listing_photos")
public class ListingPhoto {

    @Id
    private UUID id;

    @Column(nullable = false)
    private int position;

    @Column(name = "object_key", nullable = false, columnDefinition = "text")
    private String objectKey;

    @Column(nullable = false)
    private int width;

    @Column(nullable = false)
    private int height;

    protected ListingPhoto() {}

    public UUID getId() { return id; }
    public int getPosition() { return position; }
    public String getObjectKey() { return objectKey; }
    public int getWidth() { return width; }
    public int getHeight() { return height; }
}
