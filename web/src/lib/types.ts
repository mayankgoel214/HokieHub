// Mirrors ListingView in the API (api/src/main/java/edu/vt/hokiehub/listing/ListingView.java).

export type Kind = "SUBLET" | "TICKET" | "RIDE" | "ITEM";
export type Status = "OPEN" | "PENDING" | "CLOSED";

export type SubletDetails = { area: string; startsOn: string; endsOn: string; bedrooms: number; furnished: boolean };
export type TicketDetails = {
  sport: "FOOTBALL" | "MENS_BASKETBALL" | "WOMENS_BASKETBALL";
  opponent: string;
  gameOn: string;
  faceValueCents: number;
};
export type RideDetails = {
  role: "OFFERING" | "LOOKING";
  origin: string;
  destination: string;
  departsAt: string;
  seats: number;
};
export type ItemDetails = {
  category: "TEXTBOOKS" | "FURNITURE" | "ELECTRONICS" | "KITCHEN" | "CLOTHING" | "BIKES" | "GAME_DAY" | "SERVICES" | "OTHER";
  condition: "NEW" | "LIKE_NEW" | "GOOD" | "FAIR" | "NOT_APPLICABLE";
};

type Base = {
  id: string;
  title: string;
  body: string;
  priceCents: number;
  status: Status;
  /** Held after three reports (decision 13); only its owner ever sees it. */
  held: boolean;
  createdAt: string;
  owner: { id: string; displayName: string; verifiedVt: boolean; memberSince: string };
  /** In the owner's order; width and height reserve the space before it loads. */
  photos: Photo[];
};

export type Photo = { id: string; url: string; width: number; height: number };

export type Listing =
  | (Base & { kind: "SUBLET"; details: SubletDetails })
  | (Base & { kind: "TICKET"; details: TicketDetails })
  | (Base & { kind: "RIDE"; details: RideDetails })
  | (Base & { kind: "ITEM"; details: ItemDetails });

// Mirrors ChatViews in the API (api/src/main/java/edu/vt/hokiehub/chat/ChatViews.java).
export type ChatMessage = { id: string; conversationId: string; senderId: string; body: string; sentAt: string };
export type Conversation = {
  id: string;
  listing: { id: string; title: string; kind: Kind; status: Status };
  other: { id: string; displayName: string };
  role: "ASKER" | "OWNER";
  lastMessage: { body: string; sentAt: string; mine: boolean } | null;
  unread: boolean;
  createdAt: string;
};
export type Thread = { conversation: Conversation; messages: ChatMessage[] };
