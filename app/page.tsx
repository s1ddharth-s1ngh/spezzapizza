import Image from "next/image";
import gorgonzola from "./foto/gorgonzola-pere-3d.webp";
import hamburger from "./foto/hamburger-ritaglio.webp";
import tagliere from "./foto/tagliere-ritaglio.webp";
import vegetariana from "./foto/vegetariana-3d.webp";
import vincenzoPizza from "./foto/vincenzo-pizza.webp";
import vincenzoSaluto from "./foto/vincenzo-saluto.webp";
import { Palco } from "./palco";
import s from "./page.module.css";
import { ApertoOra, AvvisoFeste } from "./stato";

const TEL = "tel:+390175291452";
const MAPPA =
  "https://www.google.com/maps/search/?api=1&query=Spezz%27A%20Pizza%2C%20Via%20Piave%2012%2C%2012037%20Saluzzo";
const INSTAGRAM = "https://www.instagram.com/spezz_a_pizza/";

export default function Home() {
  return (
    <>
      <header className={s.barra}>
        <nav aria-label="Sezioni della pagina">
          <a href="#pizze">Pizze</a>
          <a href="#altro">Non solo pizza</a>
          <a href="#orari">Orari</a>
        </nav>
        <a className={s.bottone} href={TEL}>
          Chiama<span className={s.numero}> 0175 291452</span>
        </a>
      </header>

      <main>
        <div className={s.racconto}>
          <Palco />
          <section className={s.testata}>
            <h1 className={s.nome}>
              <span>
                Spezz<i className={s.apostrofo}>’</i>
              </span>{" "}
              <span>A Pizza</span>
            </h1>
            <div className={s.invito}>
              <p className={s.motto}>Pizza che pizzica.</p>
              <p>
                Al taglio, da asporto e hamburger.
                <br />A Saluzzo dal 2018.
              </p>
              <ApertoOra className={s.stato} />
            </div>
          </section>
          <section className={s.passo}>
            <div>
              <h2>Al taglio</h2>
              <p>Noi la spezziamo. Tu scegli il pezzo.</p>
            </div>
          </section>
          <section className={`${s.passo} ${s.destra}`}>
            <div>
              <h2>Da asporto</h2>
              <p>Chiami, passi, la porti via che scotta.</p>
            </div>
          </section>
          <section className={s.passo}>
            <div>
              <h2>A casa tua</h2>
              <p>Consegniamo anche a domicilio.</p>
              <a className={s.bottone} href={TEL}>
                Chiama 0175 291452
              </a>
            </div>
          </section>
        </div>

        <section id="pizze" className={s.pizze}>
          <h2>Le pizze</h2>
          <article className={s.vegetariana}>
            <Image src={vegetariana} alt="Pizza vegetariana con una fetta staccata" sizes="(min-width: 800px) min(35vw, 625px), 72vw" />
            <div>
              <h3>Vegetariana</h3>
              <p>Pomodoro, mozzarella, verdure cotte e grana.</p>
            </div>
          </article>
          <article className={s.gorgonzola}>
            <Image src={gorgonzola} alt="Pizza gorgonzola e pere con una fetta staccata" sizes="(min-width: 800px) min(38vw, 675px), 72vw" />
            <h3>Gorgonzola e pere</h3>
          </article>
          <div className={s.menu}>
            <div>
              <h3>Dal nostro menù</h3>
              <ul>
                <li>Vegetariana</li>
                <li>Gorgonzola e pere</li>
                <li>Quattro formaggi</li>
              </ul>
            </div>
            <div>
              <h3>D’autunno e d’inverno</h3>
              <ul>
                <li>Peperoni e bagna cauda</li>
                <li>Fonduta e speck</li>
                <li>Fonduta e funghi</li>
                <li>Porri e salsiccia</li>
              </ul>
            </div>
          </div>
        </section>

        <section className={s.chi}>
          <div>
            <h2>Vincenzo</h2>
            <p>
              Ci mette la faccia.
              <br />E le mani in pasta, dal 2018.
            </p>
          </div>
          <div className={s.ritratto}>
            <Image src={vincenzoPizza} alt="Vincenzo con una pizza appena sfornata" sizes="(min-width: 800px) min(28vw, 500px), 78vw" />
          </div>
        </section>

        <section id="altro" className={s.altro}>
          <h2>Non solo pizza</h2>
          <article className={s.burger}>
            <Image src={hamburger} alt="" sizes="(min-width: 800px) min(34vw, 600px), 72vw" />
            <div>
              <h3>Hamburger</h3>
              <p>
                Fumante.
                <br />
                Da mordere a due mani.
              </p>
            </div>
          </article>
          <article className={s.taglieri}>
            <Image src={tagliere} alt="" sizes="(min-width: 800px) min(32vw, 575px), 72vw" />
            <div>
              <h3>Taglieri</h3>
              <p>Salumi, formaggi e fritti per accendere l’aperitivo.</p>
            </div>
          </article>
          <dl className={s.resto}>
            <div>
              <dt>Focaccia farcita</dt>
              <dd>Da dividere. Oppure no.</dd>
            </div>
            <div>
              <dt>Arancini</dt>
              <dd>Bollenti. Soffiaci sopra.</dd>
            </div>
            <div>
              <dt>Dolci</dt>
              <dd>Bombolone alla crema, meringata.</dd>
            </div>
            <div>
              <dt>Caffè</dt>
              <dd>Nero e bollente.</dd>
            </div>
          </dl>
        </section>

        <section id="orari" className={s.contatti}>
          <h2>Passa finché è calda</h2>
          <div className={s.dove}>
            <div>
              <h3>Quando</h3>
              <ApertoOra className={s.stato} />
              <AvvisoFeste className={s.avviso} />
              <dl className={s.orari}>
                <div>
                  <dt>Lunedì, da mercoledì a sabato</dt>
                  <dd>
                    11–15 <br />
                    17–22
                  </dd>
                </div>
                <div>
                  <dt>Domenica</dt>
                  <dd>17–22</dd>
                </div>
                <div>
                  <dt>Martedì</dt>
                  <dd>chiuso</dd>
                </div>
              </dl>
            </div>
            <div>
              <h3>Dove</h3>
              <address>
                Via Piave 12
                <br />
                12037 Saluzzo (CN)
              </address>
              <a href={MAPPA}>Apri la mappa</a>
            </div>
            <div>
              <h3>Tavolo o consegna</h3>
              <p>Per prenotare o farti portare la pizza a casa, chiama.</p>
            </div>
          </div>
          <a className={s.telefono} href={TEL}>
            0175 291452
          </a>
          <Image className={s.saluto} src={vincenzoSaluto} alt="Vincenzo sorride a mani giunte" sizes="(min-width: 800px) min(20vw, 350px), 56vw" />
        </section>
      </main>

      <footer className={s.piede}>
        <p>Spezz’A Pizza di Spezzano Vincenzo &amp; C. S.a.s.</p>
        <a href={INSTAGRAM}>Instagram</a>
      </footer>
    </>
  );
}
