# reading-mark — zakładka czytania

`/tu` wstawia na końcu rozmowy dwie poziome kreski: znacznik, gdzie skończyłeś czytać.
Działa wszędzie, także w sesjach chmurowych oglądanych na telefonie.

Kolorowanie poniżej wymaga aplikacji, która rysuje elementy modów (terminal,
aplikacja desktopowa, VS Code). Aplikacja mobilna i claude.ai nie rysują ich
w sesjach chmurowych (anthropics/claude-code#106320).

Mod do Claude Code. Pod każdą wiadomością Claude'a pojawia się mały kwadracik.
Stuknięcie go otwiera ciemny pasek z trzema ostatnio użytymi kolorami i tęczą.

- Stuknięcie koloru maluje tło wiadomości od tej w górę, aż do Twojej ostatniej
  wiadomości albo do innego koloru zaznaczonego wcześniej w tym bloku.
- Stuknięcie koloru, który wiadomość już ma (biała obwódka), zdejmuje zaznaczenie.
- Tęcza otwiera paletę 60 kolorów; wybrany kolor trafia na początek ostatnich.

Zaznaczenia zostają w rozmowie (także po wznowieniu sesji), a trzy ostatnie
kolory są wspólne dla wszystkich sesji.
