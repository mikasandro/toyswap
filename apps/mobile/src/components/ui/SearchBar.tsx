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

}



export const SearchBar = forwardRef<SearchBarHandle, SearchBarProps>(function SearchBar(

  { value, onChangeText, placeholder = "Rechercher un jouet…", autoFocus = false, onSubmit },

  ref

) {

  const inputRef = useRef<TextInputType>(null);



  useImperativeHandle(ref, () => ({

    focus: () => {

      inputRef.current?.focus();

    },

  }));



  return (

    <View style={styles.wrap}>

      <Text style={styles.icon}>🔍</Text>

      <TextInput

        ref={inputRef}

        style={styles.input}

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

  icon: {

    fontSize: 16,

    marginRight: spacing.sm,

    opacity: 0.7,

  },

  input: {

    flex: 1,

    paddingVertical: 14,

    fontFamily: text.body.fontFamily,

    fontSize: 15,

    color: colors.deep,

  },

});

