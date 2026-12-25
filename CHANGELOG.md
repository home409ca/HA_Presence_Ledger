# Historia zmian

## 0.1.4

- Lista wybranych osób z miesięczną frekwencją i saldem.
- Własny nagłówek i niezależna widoczność elementów karty w edytorze.

## 0.1.3

- Ręczna deklaracja dnia pracy lub opieki bez godzin. Cofnięcie przywraca wcześniejszą korektę.
- Automatyczne ładowanie karty przy uruchomieniu frontendu, niezależnie od otwarcia panelu.

## 0.1.2

- Wspólny pulpit i widoki osób z trzema poziomami szczegółów oraz czterema motywami.
- Dni pracy i opieki w stosunku do planu, prosty widok pobytów w domu.
- Automatyczne bilansowanie miesięczne bez zatwierdzania i odliczania przerwy. Zmienia sposób przeliczania poprzednich okresów.
- Wykrywanie dni bez wejścia tylko przy ciągłym monitorowaniu regularnego grafiku.

## 0.1.1

- Dodawanie osób i edycja stref przez Konfiguruj w istniejącym wpisie Home Assistant.
- Zmiana obsługi formularzy w panelu, walidacja duplikatów i brakujących stref.
- Czas pobytu w każdej strefie, w tym w Domu, na pulpicie i w historii.

## 0.1.0 · wersja testowa

- Dodano konfigurację przez Home Assistant, stabilizację zmian stanów i historię SQLite.
- Wprowadzono harmonogramy, bilanse, opiekę bez trackera dziecka i korekty.
- Dodano panel administratora, kartę z edytorem i sześcioma widokami, eksport CSV i sygnalizację problemów ze źródłami.
- Przed pierwszym wydaniem należy zweryfikować instalację, aktualizację i restart w testowym HA oraz przejść walidację HACS.
