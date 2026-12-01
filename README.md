# Vuorodemo

Demo: https://kotovatest.infinityfreeapp.com · Koodi: https://github.com/DenParvi/vuorodemo · Video: https://youtu.be/v9uEzZVX6Fo

Sovellus auttaa siivousyritystä suunnittelemaan vuorot ja hoitamaan päivittäistä työnjohtoa.

Demossa lähtötiedot ovat seuraavat: yrityksessä on 8 työntekijää, työpäivä on klo 6–16 ja sunnuntai on vapaapäivä. Jokaiseen työhön tarvitaan kaksi työntekijää. Työn kesto riippuu siivouksen tyypistä ja kohteen pinta-alasta, ja matka-aika sisältyy kestoon. Tarkemmat parametrit pitää suunnitella erikseen työn erityispiirteiden ja kertyneen kokemuksen perusteella.

Etusivulla käyttäjä valitsee roolin: asiakas, työntekijä tai yritys. Roolin valinta on vain demoa varten. Oikeassa tuotteessa asiakas pääsee omaan näkymäänsä suoraan yrityksen verkkosivuilta, ja työntekijä ja esihenkilö kirjautuvat omilla tunnuksillaan.

Asiakas täyttää lomakkeen: siivouksen tyyppi, pinta-ala, osoite ja likaisuus. Sovellus laskee työn keston ja näyttää kalenterissa vain ne ajat, jolloin kaksi työntekijää on vapaana. Asiakas valitsee ajan ja vahvistaa varauksen.

Uusi työ näkyy kaikille vapaille työntekijöille. Työn saavat kaksi ensimmäistä, jotka painavat ”Ota työ”. Työntekijä voi perua oman vuoronsa, jolloin työ tarjotaan taas muille. Työn jälkeen se merkitään valmiiksi. Työntekijä näkee omat tuntinsa kuukauden ajalta.

Yritys näkee kaikkien töiden kalenterin ja jokaisen päivän aikataulun työntekijöittäin. Työt, joista puuttuu tekijä, näkyvät punaisella. Esihenkilö voi itse lisätä tilauksen (esimerkiksi puhelimessa sovitun), määrätä tai vaihtaa työntekijän ja lisätä vierastyöntekijän.

Samaa työntekijää ei voi merkitä kahteen työhön samaan aikaan, eivätkä kaksi ihmistä voi varata samaa paikkaa yhtä aikaa. Tämä tarkistetaan tietokannassa.

Toteutus: HTML, CSS, JavaScript, PHP ja MySQL. Käyttöliittymä toimii puhelimessa, tabletissa ja tietokoneella. Palvelin toimii rajapintana (API), joten siihen voi myöhemmin liittää mobiilisovelluksen. Kaikki tilanteet on testattu käsin. Ilmoituksia (push, tekstiviesti) ja matka-ajan laskentaa osoitteiden perusteella ei vielä ole.

Testitunnukset ja salasanat löytyvät kirjautumissivulta: ne voi valita klikkaamalla tai kirjoittaa itse.
