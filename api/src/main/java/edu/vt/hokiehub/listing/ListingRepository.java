package edu.vt.hokiehub.listing;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ListingRepository extends JpaRepository<Listing, UUID> {

    /**
     * Step one of a feed page: only ids, in order, straight from the indexes. Ranking by text
     * relevance needs ts_rank, which JPQL cannot express, hence native SQL here and only here.
     */
    @Query(value = """
            select l.id from listings l
            where l.status = 'OPEN' and l.held_at is null
              and not exists (select 1 from members m where m.id = l.owner_id and m.restricted_at is not null)
              and (cast(:kind as text) is null or l.kind = cast(:kind as text))
              and (cast(:q as text) is null or l.search @@ websearch_to_tsquery('english', cast(:q as text)))
            order by
              case when cast(:q as text) is null then 0
                   else ts_rank(l.search, websearch_to_tsquery('english', cast(:q as text))) end desc,
              l.created_at desc, l.id
            limit :limit offset :offset
            """, nativeQuery = true)
    List<UUID> findFeedIds(String kind, String q, int limit, int offset);

    /** Step two: the rows with their owners in one statement (JOINED inheritance adds the detail tables). */
    @EntityGraph(attributePaths = "owner")
    @Query("select l from Listing l where l.id in :ids")
    List<Listing> findWithOwnerByIdIn(Collection<UUID> ids);

    @Query(value = "select exists (select 1 from reports where listing_id = :id)", nativeQuery = true)
    boolean hasReports(UUID id);

    @EntityGraph(attributePaths = "owner")
    @Query("select l from Listing l where l.owner.id = :ownerId order by l.createdAt desc")
    List<Listing> findByOwner(UUID ownerId);
}
