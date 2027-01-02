import { useLocale } from "../i18n/LocaleContext";
import { FormatArticle } from "./ContentPage";

export function KaraokePage() {
  const { locale } = useLocale();
  const de = locale === "de";
  return (
    <FormatArticle kind="karaoke" title={de ? "Karaoke-Abend" : "Karaoke Night"} intro={
      <p>{de
        ? "Öffne den jeweiligen Karaoke-Abend, um dir einen Song zu wünschen und deinen Platz in der Warteschlange zu verfolgen."
        : "Open the page for a specific karaoke night to request a song and track your place in the queue."}</p>
    } />
  );
}
