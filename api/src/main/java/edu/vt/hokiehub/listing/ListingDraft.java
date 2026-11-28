package edu.vt.hokiehub.listing;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;

/**
 * What a member sends to post a listing. The "kind" property picks the shape. Field-level limits
 * are annotations; rules that compare fields or depend on today live in {@link ListingRules}.
 */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "kind")
@JsonSubTypes({
    @JsonSubTypes.Type(value = ListingDraft.SubletDraft.class, name = "SUBLET"),
    @JsonSubTypes.Type(value = ListingDraft.TicketDraft.class, name = "TICKET"),
    @JsonSubTypes.Type(value = ListingDraft.RideDraft.class, name = "RIDE"),
    @JsonSubTypes.Type(value = ListingDraft.ItemDraft.class, name = "ITEM")
})
public sealed interface ListingDraft {

    /**
     * Strips before validation sees it, so "  ab  " fails @Size instead of the database (a 500).
     * Null bytes are removed too: Postgres text cannot hold them and would answer with a 500.
     */
    static String clean(String s) {
        return s == null ? null : s.replace(String.valueOf((char) 0), "").strip();
    }

    String title();
    String body();
    Integer priceCents();

    record SubletDraft(
            @NotBlank @Size(min = 3, max = 90) String title,
            @Size(max = 4000) String body,
            @NotNull @Min(0) @Max(1_000_000) Integer priceCents,
            @NotBlank @Size(min = 2, max = 60) String area,
            @NotNull LocalDate startsOn,
            @NotNull LocalDate endsOn,
            @NotNull @Min(1) @Max(6) Integer bedrooms,
            boolean furnished) implements ListingDraft {
        public SubletDraft {
            title = clean(title); body = clean(body); area = clean(area);
        }
    }

    record TicketDraft(
            @NotBlank @Size(min = 3, max = 90) String title,
            @Size(max = 4000) String body,
            @NotNull @Min(0) @Max(100_000) Integer priceCents,
            @NotNull Sport sport,
            @NotBlank @Size(min = 2, max = 60) String opponent,
            @NotNull LocalDate gameOn,
            @NotNull @Min(0) @Max(100_000) Integer faceValueCents) implements ListingDraft {
        public TicketDraft {
            title = clean(title); body = clean(body); opponent = clean(opponent);
        }
    }

    record RideDraft(
            @NotBlank @Size(min = 3, max = 90) String title,
            @Size(max = 4000) String body,
            @NotNull @Min(0) @Max(50_000) Integer priceCents,
            @NotNull RideRole role,
            @NotBlank @Size(min = 2, max = 60) String origin,
            @NotBlank @Size(min = 2, max = 60) String destination,
            @NotNull Instant departsAt,
            @NotNull @Min(1) @Max(7) Integer seats) implements ListingDraft {
        public RideDraft {
            title = clean(title); body = clean(body); origin = clean(origin); destination = clean(destination);
        }
    }

    record ItemDraft(
            @NotBlank @Size(min = 3, max = 90) String title,
            @Size(max = 4000) String body,
            @NotNull @Min(0) @Max(1_000_000) Integer priceCents,
            @NotNull ItemCategory category,
            @NotNull ItemCondition condition) implements ListingDraft {
        public ItemDraft {
            title = clean(title); body = clean(body);
        }
    }
}
