package edu.vt.hokiehub.chat;

import edu.vt.hokiehub.chat.ChatViews.MessageView;
import java.util.List;
import java.util.UUID;

/** Raised when a message is saved; delivered to both people only after the transaction commits. */
public record MessageSent(List<UUID> recipients, MessageView message) {}
