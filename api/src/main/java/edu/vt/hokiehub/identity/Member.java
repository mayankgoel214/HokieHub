package edu.vt.hokiehub.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "members")
public class Member {

    @Id
    private UUID id;

    @Column(nullable = false, columnDefinition = "text")
    private String email;

    @Column(name = "display_name", nullable = false, columnDefinition = "text")
    private String displayName;

    @Column(name = "joined_at", nullable = false, insertable = false, updatable = false)
    private Instant joinedAt;

    /** Set by three reports from different students (decision 13): no new listings or chats. */
    @Column(name = "restricted_at", insertable = false, updatable = false)
    private Instant restrictedAt;

    protected Member() {}

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getDisplayName() { return displayName; }
    public Instant getJoinedAt() { return joinedAt; }
    public boolean isRestricted() { return restrictedAt != null; }
}
