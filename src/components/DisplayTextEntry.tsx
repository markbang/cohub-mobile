import { useState } from "react";
import { TextInput, View } from "react-native";
import { IconButton } from "@/src/ui";
import { useAppTheme } from "@/src/theme";

/**
 * Text is sent as a whole on Return, so an input method's composition (pinyin, kana) never reaches
 * the computer half-typed. Return or Backspace on an empty field press those keys on the computer
 * when the screen accepts keys; a text-only screen ignores that Return.
 */
export function DisplayTextEntry({ placeholder, sendLabel, onText, onKey }: {
  placeholder: string;
  sendLabel: string;
  onText: (text: string) => void;
  onKey?: (key: string) => void;
}) {
  const theme = useAppTheme();
  const [draft, setDraft] = useState("");
  const submit = () => {
    if (draft) {
      onText(draft);
      setDraft("");
    } else onKey?.("Enter");
  };
  return <View className="flex-row items-center gap-2 px-3 pb-2">
    <TextInput
      autoFocus
      value={draft}
      onChangeText={setDraft}
      placeholder={placeholder}
      placeholderTextColor={theme.colors.textFaint}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="send"
      submitBehavior="submit"
      onSubmitEditing={submit}
      onKeyPress={(event) => { if (event.nativeEvent.key === "Backspace" && !draft) onKey?.("Backspace"); }}
      blurOnSubmit={false}
      accessibilityLabel={placeholder}
      className="min-h-11 min-w-0 flex-1 rounded-sm bg-surface-raised px-3 text-body text-fg"
    />
    <IconButton name="arrow-up" label={sendLabel} tone="accent" onPress={submit} disabled={!draft && !onKey} />
  </View>;
}
