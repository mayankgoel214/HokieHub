package edu.vt.hokiehub.listing;

import edu.vt.hokiehub.identity.Member;
import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

/** A student ticket for one game. Never priced above face value (VT rule, also a DB trigger). */
@Entity
@Table(name = "ticket_details")
@DiscriminatorValue("TICKET")
@PrimaryKeyJoinColumn(name = "listing_id")
public class Ticket extends Listing {

    @Enumerated(EnumType.STRING) @Column(nullable = false, columnDefinition = "text") private Sport sport;
    @Column(nullable = false, columnDefinition = "text") private String opponent;
    @Column(name = "game_on", nullable = false) private LocalDate gameOn;
    @Column(name = "face_value_cents", nullable = false) private int faceValueCents;

    protected Ticket() {}

    Ticket(Member owner, ListingDraft.TicketDraft d, Instant now) {
        super(owner, d.title(), d.body(), d.priceCents(), now);
        this.sport = d.sport();
        this.opponent = d.opponent().strip();
        this.gameOn = d.gameOn();
        this.faceValueCents = d.faceValueCents();
    }

    @Override public Kind kind() { return Kind.TICKET; }

    @Override protected String kindSearchWords() {
        String sportWords = switch (sport) {
            case FOOTBALL -> "football lane stadium";
            case MENS_BASKETBALL -> "basketball mens cassell";
            case WOMENS_BASKETBALL -> "basketball womens cassell";
        };
        return "ticket tickets game " + sportWords + " " + opponent;
    }

    public Sport getSport() { return sport; }
    public String getOpponent() { return opponent; }
    public LocalDate getGameOn() { return gameOn; }
    public int getFaceValueCents() { return faceValueCents; }
}
