# HA Presence Ledger — specyfikacja produktu i brief dla agenta AI

Wersja dokumentu: 1.0  
Status: specyfikacja wymagań dla implementacji MVP  
Język interfejsu: polski (z możliwością późniejszego tłumaczenia)  
Docelowa platforma: Home Assistant, instalacja przez HACS

---

## 1. Cel projektu

HA Presence Ledger to lekka integracja Home Assistant służąca do ewidencjonowania pobytów osób w wybranych strefach HA i przekształcania surowych zmian lokalizacji w czytelne zdarzenia oraz statystyki.

To nie jest system ciągłego śledzenia GPS ani zamiennik aplikacji do śledzenia telefonu. Integracja ma zapisywać wyłącznie istotne zdarzenia, np.:

- wejście do strefy,
- wyjście ze strefy,
- czas rozpoczęcia i zakończenia pobytu,
- dzienny wynik obecności w pracy,
- wizytę dziecka w żłobku oraz czas pobytu,
- osobę, która przywiozła lub odebrała dziecko.

Głównym zastosowaniem jest prywatna, orientacyjna ewidencja obecności w pracy oraz rodzinnych wizyt w określonych miejscach. Dane mają być przechowywane niezależnie od Home Assistant Recorder.

### Najważniejsze założenia

1. Jedna integracja obsługuje wiele osób i wiele monitorowanych miejsc.
2. Każda osoba ma własne źródła lokalizacji, zestaw monitorowanych stref, harmonogramy i ustawienia.
3. Integracja automatycznie wykrywa strefy `zone.*` istniejące w Home Assistant.
4. Użytkownik sam wskazuje, które osoby i strefy mają być monitorowane.
5. Historia ma być mała: zapisujemy pobyty i zdarzenia, a nie każdą aktualizację GPS.
6. Własna baza danych ma być niezależna od Recordera.
7. Dostępne mają być jednocześnie:
   - panel boczny (pełna aplikacja do konfiguracji, przeglądania i korekt),
   - karta Lovelace (szybki podgląd i statystyki).
8. Karta ma umożdzieckoć wybór: wszyscy / konkretna osoba.
9. Integracja ma być lekka i odpowiednia dla małego serwera Home Assistant.

---

## 2. Nazwa, repozytorium i dystrybucja

- Nazwa: **HA Presence Ledger**
- Slug domeny integracji: `presence_ledger`
- Repozytorium GitHub: `HA_Presence_Ledger`
- Instalacja: HACS jako integracja niestandardowa.
- Wymagane pliki repozytorium:
  - `custom_components/presence_ledger/manifest.json`
  - `__init__.py`
  - `config_flow.py`
  - `const.py`
  - `coordinator.py`
  - `storage.py`
  - `models.py`
  - `binary_sensor.py` / `sensor.py` (jeśli potrzebne encje)
  - `services.yaml` (jeśli implementowane usługi)
  - `strings.json`
  - `translations/pl.json`
  - `translations/en.json`
  - `hacs.json`
  - `README.md`
  - `LICENSE`
  - `.gitignore`
  - dokumentacja i zasoby frontendowe
- Wersjonowanie zgodne z Semantic Versioning.
- Kod powinien być zgodny z aktualnymi wzorcami integracji Home Assistant i HACS w momencie implementacji. Agent ma sprawdzić aktualną dokumentację HA/HACS, zamiast polegać na przestarzałych przykładach.

---

## 3. Pojęcia i model danych

### 3.1 Osoba

Osoba jest oparta przede wszystkim na encji `person.*` Home Assistant. Dla każdej osoby można wskazać jeden lub więcej `device_tracker.*` jako źródła lokalizacji, jeżeli architektura HA i dostępne encje tego wymagają.

Przykładowe osoby:
- Osoba 1,
- Osoba 2,
- Dziecko.

Dla dziecka nie jest wymagany własny tracker. Obecność dziecka w żłobku może być wywnioskowana z wizyt rodziców.

### 3.2 Strefa

Integracja pobiera dostępne encje `zone.*` z rejestru/stanów HA i udostępnia je w selektorze. Użytkownik przypisuje strefy do monitorowania dla każdej osoby.

Przykładowe strefy:
- Dom,
- Praca,
- Żłobek,
- inne dowolne strefy zdefiniowane przez użytkownika.

Ta sama strefa może być przypisana wielu osobom, ale każda osoba ma niezależne reguły i historię.

Zmiana lub usunięcie strefy w HA powinna być obsłużona bez awarii integracji. Brakująca strefa ma być oznaczona jako niedostępna/nieaktywna w konfiguracji, a nie po cichu usuwana z historii.

### 3.3 Pobyt (visit)

Pobyt to okres od potwierdzonego wejścia do strefy do potwierdzonego wyjścia ze strefy.

Minimalne pola:
- unikalny identyfikator,
- identyfikator osoby,
- identyfikator strefy,
- `started_at`,
- `ended_at` (może być puste, jeśli pobyt nadal trwa),
- źródłowa encja/encje,
- status jakości danych (np. complete, interrupted, inferred, manually_corrected),
- opcjonalna notatka.

### 3.4 Dzienny rekord pracy

Dzienny rekord pracy jest agregatem pobytu w strefie typu „praca”. Powinien przechowywać:
- osobę,
- datę lokalną,
- planowany przedział pracy,
- pierwsze wejście,
- ostatnie wyjście,
- łączny czas obecności w strefie,
- czas zaliczony do dziennej normy,
- odchylenie od planu,
- saldo dnia,
- klasyfikację dnia,
- informację, czy wymaga ręcznego potwierdzenia,
- ręczne korekty i powód korekty.

Nie należy zakładać, że czas pobytu w strefie jest zawsze równy formalnemu czasowi pracy. To prywatna ewidencja oparta na lokalizacji.

---

## 4. Konfiguracja integracji

Konfiguracja ma być dostępna przez UI Home Assistant (Config Flow), bez konieczności edycji YAML.

### 4.1 Pierwsza konfiguracja

Po dodaniu integracji użytkownik:
1. Nadaje opcjonalną nazwę instancji.
2. Wybiera osoby `person.*`, które chce monitorować.
3. Dla każdej osoby przypisuje źródło lokalizacji (domyślnie encja `person.*`; opcjonalnie jawnie wybrane `device_tracker.*`).
4. Wybiera strefy `zone.*`, które mają być monitorowane.
5. Wybiera typ interpretacji każdej strefy:
   - praca,
   - żłobek/szkoła/opieka,
   - zwykły pobyt / inne.
6. Ustawia retencję danych.
7. Kończy konfigurację.

### 4.2 Konfiguracja osób

Każda osoba ma niezależne ustawienia:
- encja `person.*`,
- źródłowe `device_tracker.*` (jeden lub więcej, jeśli obsługiwane),
- aktywność monitorowania,
- lista monitorowanych stref,
- własny harmonogram pracy,
- własne reguły tolerancji,
- własny okres bilansowania,
- własne wyjątki i korekty.

Nie wolno zakładać wspólnego harmonogramu dla wszystkich domowników.

### 4.3 Automatyczne wykrywanie stref

- Integracja automatycznie pobiera strefy `zone.*`.
- Lista ma być odświeżana po zmianach w HA lub po ponownym otwarciu konfiguracji.
- Użytkownik wybiera istniejące strefy z listy, a nie wpisuje ich identyfikatory ręcznie.
- Należy obsłużyć strefy `home` i strefy niestandardowe.
- Jeśli HA nie udostępnia strefy lub encji w danym momencie, integracja nie może interpretować tego jako wyjścia osoby.

### 4.4 Retencja

- Domyślna retencja: 24 miesiące.
- Użytkownik może zmienić retencję, np. 3, 6, 12, 24, 36 miesięcy lub bez automatycznego usuwania.
- Retencja ma dotyczyć historii pobytów i rekordów dziennych.
- Usuwanie starych danych powinno być wykonywane okresowo i bez blokowania HA.
- Możliwość eksportu CSV przed usunięciem danych.
- Dane konfiguracyjne i harmonogramy nie mogą być usuwane razem z historią.

---

## 5. Moduł pracy

### 5.1 Indywidualne harmonogramy

Każda osoba może mieć inny harmonogram. Przykład:

| Dzień | Osoba 1 | Osoba 2 |
|---|---|---|
| Poniedziałek | 07:00–15:00 | 08:00–16:00 |
| Wtorek | 07:00–15:00 | 08:00–16:00 |
| Środa | 07:00–15:00 | 10:00–18:00 |
| Czwartek | 07:00–15:00 | 08:00–16:00 |
| Piątek | 07:00–15:00 | 08:00–16:00 |

To wyłącznie przykład. Harmonogram musi być edytowalny osobno dla każdej osoby i każdego dnia tygodnia.

Obsługiwane:
- różne godziny w poszczególne dni tygodnia,
- różne długości dni,
- dni bez pracy,
- praca zmianowa / przedziały przechodzące przez północ (jeżeli agent uzna to za wykonalne w MVP; w przeciwnym razie jasno oznaczyć jako funkcję kolejnego etapu),
- wyjątki dla konkretnej daty,
- urlop, chorobowe, dzień wolny i inne typy nieobecności,
- ręczna zmiana planu dla wybranego dnia,
- święta i dni wolne (bez automatycznego zakładania lokalnego kalendarza; użytkownik powinien móc je wprowadzić lub zaimportować w przyszłości).

### 5.2 Rozpoznawanie pełnego dnia i przesunięć

Integracja ma rozróżniać czas obecności od zgodności z godzinami planu.

Przykładowy standard: 07:00–15:00, dzienna norma 8 godzin.

| Rzeczywista obecność | Interpretacja |
|---|---|
| 07:00–15:00 | pełny dzień, zgodnie z planem |
| 06:00–14:00 | pełny dzień, przesunięcie o godzinę wcześniej |
| 08:00–16:00 | pełny dzień, przesunięcie o godzinę później |
| 07:00–14:00 | 7 godzin obecności, potencjalnie 1 godzina niedoboru |
| 07:00–16:00 | 9 godzin obecności, potencjalnie 1 godzina nadwyżki |
| 06:45–15:05 | drobne odchylenie; nie należy automatycznie naliczać 20 minut nadgodzin |

Kluczowa reguła:
- Pełny dzień ma być rozpoznawany przede wszystkim na podstawie łącznego czasu obecności względem dziennej normy, z uwzględnieniem tolerancji.
- Przesunięcie godzin rozpoczęcia i zakończenia nie może samo w sobie powodować niedoboru ani nadwyżki, jeżeli łączny czas odpowiada normie.
- Przykład: przy planie 07:00–15:00 pobyt 06:00–14:00 ma być sklasyfikowany jako pełny dzień z przesunięciem -1 h.
- Przykład: pobyt 08:00–16:00 ma być pełnym dniem z przesunięciem +1 h.

Uwaga: system nie może udawać, że zna formalne zasady rozliczania czasu pracy pracodawcy. Wyniki są prywatną, orientacyjną ewidencją obecności. Użytkownik może skonfigurować przerwy niepłatne / nieuwzględniane w normie, jeśli chce je odwzorować.

### 5.3 Tolerancja

Konfigurowalna tolerancja wejścia/wyjścia, np. 10–15 minut.

Tolerancja służy do ignorowania drobnych odchyleń i zaokrąglania klasyfikacji, a nie do dopisywania czasu obecności bez ograniczeń.

Przykład:
- plan 07:00–15:00,
- obecność 06:45–15:05,
- system nie powinien automatycznie wykazywać 20 minut nadgodzin,
- powinien sklasyfikować dzień jako standardowy, jeśli ustawiona tolerancja obejmuje takie odchylenie.

Wartości surowe (pierwsze wejście, ostatnie wyjście, łączny czas) nadal powinny być dostępne w szczegółach.

### 5.4 Bilansowanie godzin

Użytkownik chce opcję automatycznego bilansowania krótszych i dłuższych dni.

Przykład:
- poniedziałek: 07:00–14:00 = -1 h,
- środa: 07:00–16:00 = +1 h,
- saldo okresu = 0 h.

Bilans powinien być osobny dla każdej osoby.

Konfiguracja:
- okres bilansowania: tydzień / miesiąc / niestandardowy,
- czy dodatnie i ujemne odchylenia mają się automatycznie kompensować,
- czy saldo przenosi się na kolejny okres,
- czy dni nieobecności są pomijane, czy wpływają na saldo (ustawienie jawne),
- czy nadwyżka może kompensować niedobór w innym dniu,
- czy ręcznie zatwierdzać wynik.

W interfejsie pokazywać osobno:
1. rzeczywistą obecność,
2. czas zaliczony do normy,
3. odchylenie dnia,
4. saldo bilansowe okresu.

Nie należy łączyć tych wartości w jedną liczbę.

### 5.5 Klasyfikacje dnia pracy

Proponowane statusy:
- zgodnie z planem,
- pełny dzień – przesunięte godziny,
- krótszy dzień,
- dłuższy dzień,
- nieobecność (tylko jeśli można ją wiarygodnie ustalić; brak danych nie może automatycznie oznaczać nieobecności),
- urlop / chorobowe / dzień wolny (wprowadzone ręcznie),
- wymaga weryfikacji,
- dane niekompletne.

System powinien umieć rozpoznać, że ktoś nie pojawił się w pracy, ale nie może automatycznie oznaczyć dnia jako nieobecności, dopóki nie upłynie określony czas i nie ma pewności, że tracker działał. Brak lokalizacji lub `unknown`/`unavailable` nie jest dowodem nieobecności.

---

## 6. Moduł żłobka / szkoły / opieki

Dziecko nie musi mieć własnego trackera. Pobyt dziecka w żłobku może być wnioskowany z wizyt rodziców w strefie żłobka.

### 6.1 Reguła wizyt

Przykładowy dzień:
- 07:18 – Osoba 1 pojawia się w strefie żłobka i pozostaje tam przez minimalny czas; system rejestruje przywiezienie dziecka.
- 07:32 – Osoba 1 opuszcza strefę.
- 15:42 – Osoba 2 pojawia się w strefie żłobka; system rejestruje odebranie dziecka.
- 15:51 – Osoba 2 opuszcza strefę.
- Czas pobytu dziecka: od 07:18 do 15:42 = 8 h 24 min.
- Przywiózł: Osoba 1.
- Odebrała: Osoba 2.

### 6.2 Ustawienia żłobka

- Wybór strefy żłobka.
- Wskazanie rodziców, których wizyty mogą oznaczać przywiezienie/odebranie.
- Minimalny czas pobytu rodzica w strefie, np. 2–3 minuty.
- Maksymalny sensowny czas na rozpoznanie wizyty / reguły ponownego wejścia.
- Godziny, w których zdarzenia są uznawane za przywiezienie lub odbiór.
- Możliwość ręcznej korekty.
- Możliwość oznaczenia, że danego dnia dziecko nie było w żłobku.
- Obsługa sytuacji, gdy ten sam rodzic przywozi i odbiera.
- Obsługa sytuacji, gdy rodzic wyjdzie i wróci w krótkim czasie.
- Obsługa wizyty obu rodziców jednocześnie.
- Możliwość wskazania alternatywnej osoby odbierającej w przyszłości.

### 6.3 Ostrożność interpretacji

Samo pojawienie się rodzica w strefie nie zawsze oznacza przywiezienie lub odbiór. Dlatego:
- krótki przejazd lub chwilowe przecięcie strefy nie może automatycznie utworzyć zdarzenia,
- wymagany jest minimalny czas pobytu / stabilność lokalizacji,
- zdarzenia niejednoznaczne mają status „do weryfikacji”,
- panel umożdziecko korektę godziny i osoby,
- jeśli nie ma wiarygodnego zdarzenia końcowego, pobyt dziecka pozostaje niekompletny, a nie jest zamykany losową godziną.

---

## 7. Przetwarzanie lokalizacji i niezawodność

To jeden z najważniejszych obszarów.

### 7.1 Źródła

Preferowane źródło: encja `person.*`, ponieważ HA łączy ją z przypisanymi trackerami i zwraca nazwę strefy jako stan, gdy osoba znajduje się w strefie.

Możliwość jawnego wyboru `device_tracker.*` powinna być dostępna, jeżeli użytkownik chce wskazać konkretne źródło.

Agent musi sprawdzić aktualne API HA i zaprojektować subskrypcję zmian stanów poprawnie.

### 7.2 Nie zapisuj każdej aktualizacji GPS

Integracja nie ma tworzyć rekordu dla każdej zmiany współrzędnych. Ma wykrywać przejścia między stanami:
- poza monitorowaną strefą → wejście do strefy,
- strefa → inna strefa / poza strefą → wyjście,
- wejście do kolejnej monitorowanej strefy.

### 7.3 Debounce / stabilizacja

Konfigurowalny czas potwierdzenia wejścia/wyjścia, aby ograniczyć fałszywe zdarzenia. Wartość domyślna może wynosić np. 2 minuty, ale powinna być konfigurowalna.

Jeżeli HA dostarcza wiarygodny stan strefy, mechanizm nadal powinien uwzględniać krótkie skoki GPS i flapping.

### 7.4 `unknown`, `unavailable`, brak danych

- Nigdy nie traktować `unknown` lub `unavailable` jako wyjścia ze strefy.
- Nie zamykać pobytu tylko dlatego, że tracker przestał raportować.
- Oznaczyć pobyt jako przerwany / niekompletny, jeśli po określonym czasie nie da się ustalić końca.
- Po odzyskaniu danych nie dopisywać fikcyjnego czasu.
- Panel powinien pokazać, że dane są niekompletne.

### 7.5 Restart Home Assistant

- Otwarte pobyty muszą być odtwarzane po restarcie.
- Po uruchomieniu integracja odczytuje bieżący stan osób i weryfikuje otwarte rekordy.
- Nie wolno tworzyć fikcyjnego wyjścia w czasie restartu.
- Przy niepewności pobyt powinien zostać oznaczony jako wymagający weryfikacji.

### 7.6 Zmiana czasu

Wszystkie znaczniki czasu przechowywać jako daty/czasy z informacją o strefie lub UTC, a prezentować w `Europe/Warsaw`. Poprawnie obsłużyć zmianę czasu letni/zimowy i dni, w których godzina lokalna występuje podwójnie lub nie występuje.

---

## 8. Przechowywanie danych

### 8.1 Cel

Mała, niezależna historia dla maksymalnie kilku osób i kilku stref, przez np. 24 miesiące. Nie ma potrzeby zapisywania wszystkich aktualizacji GPS.

### 8.2 Rekomendacja techniczna

Preferowane jest trwałe, niezależne od Recordera przechowywanie danych. Możliwe rozwiązania:
- JSON przez HA Store — prostszy MVP i mała ilość danych,
- SQLite — bardziej odporne i wygodne przy edycji, filtrowaniu, raportach i wielu rekordach.

Wymóg produktu: baza ma być mała i lekka. Agent powinien podjąć ostateczną decyzję po ocenie aktualnych API HA. Nie wolno używać Recordera jako jedynego źródła historii.

Jeśli zostanie wybrany JSON:
- zapis atomowy (plik tymczasowy + rename),
- nie zapisywać całego pliku przy każdym GPS update,
- zapisywać tylko po zmianie zdarzenia,
- obsłużyć uszkodzenie pliku i kopię zapasową,
- zaprojektować wersjonowanie schematu i migracje.

Jeśli zostanie wybrane SQLite:
- jeden mały plik w katalogu danych integracji,
- brak zewnętrznego serwera,
- indeksy tylko dla typowych zapytań,
- migracje schematu,
- brak zależności od bazy Recordera.

### 8.3 Minimalny zakres danych

Nie przechowywać tras GPS ani współrzędnych, jeśli nie są konieczne do rozpoznania stref. Przechowywać:
- identyfikatory osób i stref,
- czasy wejścia/wyjścia,
- klasyfikacje i obliczone podsumowania (lub dane pozwalające je obliczyć),
- źródło zdarzenia,
- ręczne korekty,
- metadane jakości.

### 8.4 Eksport i kopie

- Eksport CSV dla pobytów i raportów pracy.
- Dane powinny być objęte standardowymi kopiami HA, jeśli zapisane są w katalogu `/config`.
- Użytkownik powinien wiedzieć, gdzie znajduje się plik danych.

---

## 9. Karta Lovelace (Custom Card)

Wymagana jest osobna karta frontendowa, instalowana zgodnie z HACS (frontend / dashboard resource zgodnie z aktualnymi standardami).

### 9.1 Wybór osoby

Karta ma mieć ustawienie konfiguracji:
- `person: all` — wszyscy,
- `person: <klucz osoby>` — konkretna osoba,
- `person: selector` — karta pokazuje przełącznik osób.

W widoku `selector` użytkownik może przełączać:
- Wszyscy,
- Osoba 1,
- Osoba 2,
- Dziecko.

Nie tworzyć osobnej karty dla każdej osoby, jeśli nie jest to konieczne.

### 9.2 Pięć stylów / widoków do wyboru

Wszystkie widoki korzystają z tych samych danych. Konfiguracja karty pozwala wybrać styl:

1. **Overview / klasyczny panel statystyk**
   - kafelki: dni pracy, godziny, saldo, nieobecności,
   - ostatnia aktywność osób,
   - podsumowanie żłobka.

2. **Calendar / kalendarz obecności**
   - miesiąc w układzie kalendarza,
   - kolory statusów: pełny dzień, krótszy, dłuższy, nieobecność, wolne, brak danych,
   - kliknięcie dnia otwiera szczegóły.

3. **Timeline / oś czasu**
   - wizualizacja przedziałów pobytu osób w ciągu dnia,
   - porównanie godzin pracy Radka i Pauliny oraz pobytu dziecka w żłobku,
   - szczegóły wejść/wyjść.

4. **Report / raport**
   - statystyki miesięczne i tygodniowe,
   - czas rzeczywisty, czas zaliczony, odchylenia i saldo,
   - wykresy i eksport.

5. **Family / pulpit rodzinny**
   - aktualny stan osób,
   - gdzie przebywają,
   - dzisiejsze wydarzenia,
   - status pobytu dziecka w żłobku.

Karta powinna mieć czytelny wygląd, działać na desktopie i ekranach tabletów, wspierać motyw HA i nie wymagać zewnętrznych bibliotek, jeśli można tego uniknąć.

### 9.3 Konfiguracja karty

Przykładowa składnia (do dopracowania przez agenta):

```yaml
type: custom:presence-ledger-card
person: selector
view: overview
period: current_month
show_person_selector: true
```

Przykład karty przypisanej do jednej osoby:

```yaml
type: custom:presence-ledger-card
person: osoba_1
view: calendar
period: current_month
```

Ważne: agent ma zaprojektować rzeczywistą konfigurację i backend/frontend zgodnie z aktualnym API HA. Powyższy YAML jest przykładem koncepcyjnym.

---

## 10. Panel boczny

Obok karty ma istnieć pełny panel boczny (panel frontendowy Home Assistant).

Panel ma zawierać:

1. **Pulpit**
   - podsumowanie wszystkich osób,
   - szybki wybór osoby,
   - bieżące pobyty i ostatnie zdarzenia.

2. **Kalendarz**
   - miesięczny widok obecności,
   - wybór osoby,
   - kliknięcie dnia pokazuje szczegóły.

3. **Historia**
   - filtrowanie po osobie, strefie, dacie i typie zdarzenia,
   - lista pobytów i wejść/wyjść.

4. **Praca**
   - harmonogramy,
   - dzienne rekordy,
   - saldo i bilans,
   - nieobecności i wyjątki.

5. **Żłobek / opieka**
   - dzienne godziny pobytu,
   - kto przywiózł i odebrał,
   - korekty.

6. **Korekty**
   - dodanie/edycja/usunięcie pobytu,
   - zmiana godziny wejścia/wyjścia,
   - zmiana klasyfikacji,
   - oznaczenie dnia jako urlop/chorobowe/wolne,
   - pole na powód korekty.

7. **Ustawienia**
   - osoby i źródła lokalizacji,
   - monitorowane strefy,
   - harmonogramy,
   - tolerancje,
   - bilansowanie,
   - retencja.

8. **Eksport**
   - CSV z filtrowaniem po osobie, zakresie dat i typie danych.

Panel i karta muszą korzystać z tego samego API i tej samej logiki obliczeń. Nie duplikować reguł biznesowych w frontendzie.

---

## 11. Encje i usługi Home Assistant

Integracja może wystawiać encje podsumowujące, ale nie należy tworzyć encji dla każdego pojedynczego zdarzenia.

Przykładowe encje:
- `sensor.osoba_1_presence_today`
- `sensor.osoba_1_worked_time_today`
- `sensor.osoba_1_work_balance`
- `sensor.osoba_2_presence_today`
- `sensor.dziecko_nursery_duration_today`
- `binary_sensor.osoba_1_at_work`
- `binary_sensor.dziecko_at_nursery`

Nazwy i zestaw encji agent powinien zaprojektować spójnie, bez nadmiernej liczby encji.

Przydatne usługi:
- ręczne dodanie/korekta zdarzenia,
- zamknięcie/otwarcie pobytu (jeśli potrzebne do naprawy danych),
- oznaczenie nieobecności,
- eksport danych,
- ponowne przeliczenie statystyk.

Wszystkie operacje muszą walidować dane i nie mogą pozwalać na przypadkowe uszkodzenie historii.

---

## 12. Bezpieczeństwo, prywatność i jakość

- Dane lokalizacyjne są wrażliwe. Nie wysyłać ich do usług zewnętrznych.
- Nie wysyłać GPS, historii ani danych osób poza Home Assistant.
- Nie zapisywać współrzędnych, jeśli nie są konieczne.
- Panel powinien działać lokalnie.
- Nie wymagać konta w chmurze ani płatnego API.
- Nie wymagać dodatkowego numeru telefonu, aplikacji ani urządzenia.
- Logi nie mogą zawierać pełnej historii lokalizacji ani zbędnych danych osobowych.
- Użytkownik ma móc usunąć historię wybranej osoby lub całej integracji.
- Konfiguracja i historia powinny być rozdzielone.

---

## 13. Wymagania UX

- Konfiguracja przez UI, bez YAML.
- Wszystkie teksty interfejsu po polsku; przygotować strukturę tłumaczeń.
- Proste komunikaty błędów.
- Jasne rozróżnienie: brak danych vs nieobecność.
- Ręczne korekty muszą być łatwe do znalezienia.
- Użytkownik ma zawsze widzieć, czy wpis jest automatyczny, ręczny, niekompletny lub wymaga weryfikacji.
- Nie pokazywać fałszywej precyzji. Statystyki mają być oznaczane jako szacunkowe, jeśli wynikają z lokalizacji.

---

## 14. Kryteria akceptacji MVP

Agent powinien dostarczyć działający kod, a nie wyłącznie makiety.

### Konfiguracja i strefy
- [ ] Integracja instaluje się przez HACS.
- [ ] Można dodać integrację przez UI.
- [ ] Lista osób `person.*` jest dostępna do wyboru.
- [ ] Lista stref `zone.*` jest pobierana automatycznie.
- [ ] Można przypisać różne strefy do różnych osób.
- [ ] Ta sama strefa może być przypisana wielu osobom.
- [ ] Można przypisać osobne źródła trackerów.

### Historia
- [ ] Wejście do monitorowanej strefy tworzy pobyt po stabilizacji.
- [ ] Wyjście zamyka pobyt.
- [ ] Nie zapisuje każdej zmiany GPS.
- [ ] `unknown` / `unavailable` nie zamyka pobytu.
- [ ] Otwarte pobyty są odzyskiwane po restarcie.
- [ ] Dane są niezależne od Recordera.
- [ ] Retencja usuwa stare dane zgodnie z ustawieniem.

### Praca
- [ ] Osoba 1 i Osoba 2 mogą mieć różne grafiki.
- [ ] Można ustawić inne godziny w wybranym dniu tygodnia.
- [ ] Można wprowadzić wyjątek dla konkretnej daty.
- [ ] Pobyt 06:00–14:00 przy normie 07:00–15:00 jest pełnym dniem z przesunięciem.
- [ ] Pobyt 08:00–16:00 przy normie 07:00–15:00 jest pełnym dniem z przesunięciem.
- [ ] Pobyt 07:00–14:00 jest krótszym dniem.
- [ ] Pobyt 07:00–16:00 jest dłuższym dniem.
- [ ] 06:45–15:05 przy tolerancji nie generuje automatycznie 20 minut nadgodzin.
- [ ] Bilans ujemnych i dodatnich odchyleń działa dla wybranego okresu.
- [ ] Saldo jest liczone osobno dla każdej osoby.

### Żłobek
- [ ] Pierwsza wiarygodna wizyta rodzica może oznaczyć przywiezienie.
- [ ] Kolejna wiarygodna wizyta rodzica może oznaczyć odbiór.
- [ ] Zapisywana jest osoba przywożąca i odbierająca.
- [ ] Czas pobytu dziecka jest liczony od przywiezienia do odbioru.
- [ ] Krótkie przejazdy nie tworzą wizyt.
- [ ] Można ręcznie skorygować zdarzenia.

### Frontend
- [ ] Działa panel boczny.
- [ ] Działa karta Lovelace.
- [ ] Karta ma wybór wszyscy / Osoba 1 / Osoba 2 / Dziecko.
- [ ] Karta oferuje pięć stylów widoku: overview, calendar, timeline, report, family.
- [ ] Panel umożdziecko historię, korekty i konfigurację.
- [ ] Panel i karta korzystają z tego samego backendu.

### Jakość
- [ ] Testy jednostkowe logiki harmonogramów, tolerancji, bilansu i wizyt.
- [ ] Testy restartu i niekompletnych danych.
- [ ] Walidacja konfiguracji.
- [ ] README z instalacją, konfiguracją, przykładami i ograniczeniami.
- [ ] Brak zależności od zewnętrznej chmury.
- [ ] Brak krytycznych błędów w logach HA.

---

## 15. Zalecana kolejność implementacji

Agent ma pracować etapami, ale finalnie dostarczyć pełny projekt:

### Etap A — analiza i architektura
- Sprawdzić aktualne wzorce Home Assistant i HACS.
- Zdecydować JSON Store vs SQLite i uzasadnić wybór.
- Zaprojektować model danych, migracje i API.
- Przedstawić strukturę repozytorium.

### Etap B — backend MVP
- Config Flow.
- Odczyt osób i stref.
- Nasłuchiwanie zmian.
- Stabilizacja wejść/wyjść.
- Własny storage.
- Odtwarzanie stanu po restarcie.
- Podstawowe encje i usługi.

### Etap C — praca
- Indywidualne grafiki.
- Wyjątki kalendarzowe.
- Rozpoznawanie pełnego dnia i przesunięć.
- Tolerancje.
- Bilansowanie.

### Etap D — żłobek
- Reguły wizyt rodziców.
- Przywiezienie/odbiór.
- Czas pobytu dziecka.
- Korekty.

### Etap E — frontend
- Panel boczny.
- Karta Lovelace.
- Pięć widoków.
- Filtrowanie i szczegóły.

### Etap F — testy i wydanie
- Testy jednostkowe i integracyjne.
- README.
- HACS manifest.
- Release notes.
- Wersja gotowa do publikacji w GitHub.

Jeżeli agent nie jest w stanie wykonać wszystkiego w jednym przebiegu, ma zachować działający kod po każdym etapie i nie zastępować implementacji pustymi placeholderami.

---

## 16. Decyzje otwarte — agent ma je jawnie rozstrzygnąć

Nie należy po cichu przyjmować założeń w poniższych kwestiach. Agent powinien zaproponować rozwiązanie i opisać je w dokumentacji:

1. Czy przechowywanie MVP będzie oparte na HA Store/JSON czy lokalnym SQLite? Priorytet: prostota, odporność i niezależność od Recordera.
2. Jak dokładnie liczyć czas pracy, gdy osoba opuści strefę w środku dnia i później wróci? Czy sumować wszystkie pobyty w strefie pracy danego dnia?
3. Jak uwzględniać przerwy poza strefą pracy?
4. Czy brak wejścia do pracy może zostać oznaczony jako nieobecność automatycznie, czy tylko jako „brak potwierdzonej obecności”?
5. Jak traktować pracę przechodzącą przez północ?
6. Jak rozstrzygać niejednoznaczne wizyty w żłobku?
7. Jak obsłużyć zmianę nazwy osoby lub strefy bez utraty historii?
8. Czy pięć widoków ma być dostępnych w jednej karcie jako opcja `view`, czy jako pięć oddzielnych typów kart? Preferowane: jedna karta z parametrem `view`.

---

## 17. Instrukcja dla agenta AI

Zbuduj kompletną, działającą integrację Home Assistant **HA Presence Ledger** zgodnie z niniejszą specyfikacją.

Nie ograniczaj się do planu ani przykładowego kodu. Wygeneruj wszystkie pliki niezbędne do repozytorium GitHub i instalacji przez HACS: backend Python, frontend panelu bocznego, Custom Lovelace Card, manifesty, tłumaczenia, dokumentację, testy i pliki repozytorium.

Wymagania:
- Korzystaj z aktualnej dokumentacji Home Assistant i HACS.
- Nie wymyślaj nieistniejących API.
- Nie opieraj historii na Recorderze.
- Nie zapisuj każdej aktualizacji GPS.
- Nie traktuj `unknown`/`unavailable` jako wyjścia.
- Nie łącz harmonogramów różnych osób.
- Wszystkie obliczenia wykonuj w backendzie; frontend ma tylko prezentować dane i wysyłać akcje.
- Zadbaj o migracje danych i odporność na restart.
- Dodaj testy dla krytycznej logiki.
- Jeśli jakaś funkcja jest zbyt duża na MVP, oznacz ją jako niewdrożoną i nie pokazuj jej jako działającej.
- Na koniec podaj dokładną strukturę plików, instrukcję instalacji lokalnej, instrukcję publikacji w GitHub/HACS oraz listę znanych ograniczeń.

Najpierw przedstaw krótką architekturę i uzasadnienie wyboru storage, a następnie implementuj. Nie czekaj na potwierdzenie dla decyzji, które można bezpiecznie podjąć na podstawie tej specyfikacji; jawnie opisz przyjęte założenia.
