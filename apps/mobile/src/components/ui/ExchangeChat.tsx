import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ExchangeMessage } from "@loopi/shared";
import {
  fetchExchangeMessages,
  sendExchangeMessage,
  subscribeToExchangeMessages,
} from "../../services/exchangeService";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ExchangeChatProps {
  exchangeId: string;
  userId: string;
}

export function ExchangeChat({ exchangeId, userId }: ExchangeChatProps) {
  const [messages, setMessages] = useState<ExchangeMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);
  const seenIds = useRef(new Set<string>());

  useEffect(() => {
    seenIds.current.clear();
    (async () => {
      const data = await fetchExchangeMessages(exchangeId);
      data.forEach((m) => seenIds.current.add(m.id));
      setMessages(data);
    })();

    const unsub = subscribeToExchangeMessages(exchangeId, (message) => {
      if (seenIds.current.has(message.id)) return;
      seenIds.current.add(message.id);
      setMessages((prev) => [...prev, message]);
    });

    return unsub;
  }, [exchangeId]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  async function handleSend() {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const message = await sendExchangeMessage(exchangeId, userId, draft);
      seenIds.current.add(message.id);
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.wrap}
    >
      <Text style={styles.title}>💬 Conversation</Text>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const mine = item.senderId === userId;
          return (
            <View
              style={[
                styles.bubble,
                item.isSystem && styles.systemBubble,
                mine && !item.isSystem && styles.myBubble,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  item.isSystem && styles.systemText,
                  mine && !item.isSystem && styles.myBubbleText,
                ]}
              >
                {item.body}
              </Text>
            </View>
          );
        }}
      />
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Votre message…"
          placeholderTextColor={colors.slateLight}
          value={draft}
          onChangeText={setDraft}
          multiline
          maxLength={2000}
        />
        <Pressable
          style={[styles.sendBtn, (!draft.trim() || sending) && styles.sendBtnDisabled]}
          onPress={() => void handleSend()}
          disabled={!draft.trim() || sending}
        >
          <Text style={styles.sendBtnText}>Envoyer</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { ...text.h3, marginBottom: spacing.sm },
  list: { maxHeight: 280 },
  listContent: { gap: 8, paddingBottom: spacing.sm },
  bubble: {
    alignSelf: "flex-start",
    maxWidth: "85%",
    backgroundColor: colors.mintMuted,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  myBubble: { alignSelf: "flex-end", backgroundColor: colors.coral },
  systemBubble: {
    alignSelf: "center",
    backgroundColor: colors.sunshineMuted,
    maxWidth: "95%",
  },
  bubbleText: { ...text.body, fontSize: 14, color: colors.deep },
  myBubbleText: { color: colors.white },
  systemText: { fontSize: 12, textAlign: "center" },
  inputRow: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-end", marginTop: spacing.sm },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surface,
  },
  sendBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: colors.white, fontFamily: text.label.fontFamily, fontSize: 13 },
});
