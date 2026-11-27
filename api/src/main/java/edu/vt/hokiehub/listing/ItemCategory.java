package edu.vt.hokiehub.listing;

/** Each category carries the plain words students search with, so "bike" finds BIKES. */
public enum ItemCategory {
    TEXTBOOKS("textbook book books course"),
    FURNITURE("furniture desk chair couch bed dresser"),
    ELECTRONICS("electronics laptop monitor phone tech"),
    KITCHEN("kitchen fridge microwave appliance dorm"),
    CLOTHING("clothing clothes jacket shoes"),
    BIKES("bike bicycle scooter"),
    GAME_DAY("game day tailgate gear"),
    SERVICES("service tutoring tutor help lessons"),
    OTHER("");

    private final String searchWords;

    ItemCategory(String searchWords) {
        this.searchWords = searchWords;
    }

    public String searchWords() {
        return searchWords;
    }
}
