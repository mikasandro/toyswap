import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { colors, radius, spacing } from "../../theme/colors";

interface PasswordInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
  autoComplete?: "password" | "password-new";
}

export function PasswordInput({
  value,
  onChangeText,
  placeholder,
  style,
  autoComplete = "password",
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={[styles.container, style]}>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={colors.slate}
        secureTextEntry={!visible}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoComplete={autoComplete}
        textContentType={autoComplete === "password-new" ? "newPassword" : "password"}
      />
      <Pressable
        style={styles.toggle}
        onPress={() => setVisible((prev) => !prev)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
      >
        <Text style={styles.toggleText}>{visible ? "Masquer" : "Afficher"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  input: {
    flex: 1,
    padding: spacing.md,
    paddingRight: spacing.xs,
    fontSize: 16,
    color: colors.deep,
  },
  toggle: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  toggleText: {
    color: colors.coral,
    fontWeight: "700",
    fontSize: 13,
  },
});
