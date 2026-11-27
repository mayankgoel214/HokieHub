package edu.vt.hokiehub.identity;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface MemberRepository extends JpaRepository<Member, UUID> {

    @Query(value = "select exists (select 1 from members where email = :email and id <> :id)", nativeQuery = true)
    boolean emailHeldByAnother(String email, UUID id);

    /** One statement, safe under concurrent first requests from the same person. */
    @Modifying
    @Query(value = """
            insert into members (id, email, display_name)
            values (:id, :email, :displayName)
            on conflict (id) do update set last_seen_at = now(), email = excluded.email
            """, nativeQuery = true)
    void upsert(UUID id, String email, String displayName);
}
