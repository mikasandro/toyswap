import { forwardRef, useImperativeHandle, useRef } from "react";
import { StyleSheet, Text, TextInput, View, type TextInput as TextInputType } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

export interface SearchBarHandle {
  focus: () => void;
}

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onSubmit?: () => void;
  /** Variante plus grande pour l'accueil. */
  variant?: "default" | "large";
  /** Sans marge horizontale externe (parent gère le gutter). */
  inset?: boolean;
}

export const SearchBar = forwardRef<SearchBarHandle, SearchBarProps>(function SearchBar(
  {
    value,
    onChangeText,
    placeholder = "Rechercher un jouet…",
    autoFocus = false,
    onSubmit,
    variant = "default",
    inset = false,
  },
  ref
) {
  const inputRef = useRef<TextInputType>(null);

  useImperativeHandle(ref, () => ({
    focus: () => {
      inputRef.current?.focus();
    },
  }));

  const isLarge = variant === "large";

  return (
    <View
      style={[
        styles.wrap,
        isLarge && styles.wrapLarge,
        inset && styles.wrapInset,
        inset && isLarge && styles.wrapLargeInset,
      ]}
    >
      <Text style={[styles.icon, isLarge && styles.iconLarge]}>🔍</Text>
      <TextInput
        ref={inputRef}
        style={[styles.input, isLarge && styles.inputLarge]}
        placeholder={placeholder}
        placeholderTextColor={colors.slateLight}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={onSubmit}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    ...shadows.soft,
  },
  wrapLarge: {
    borderRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  wrapInset: {
    marginHorizontal: 0,
  },
  wrapLargeInset: {
    marginBottom: 0,
  },
  icon: {
    fontSize: 16,
    marginRight: spacing.sm,
    opacity: 0.7,
  },
  iconLarge: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontFamily: text.body.fontFamily,
    fontSize: 15,
    color: colors.deep,
  },
  inputLarge: {
    paddingVertical: 18,
    fontSize: 16,
  },
});
