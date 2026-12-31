import Image from "next/image";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import s from "./exchange.module.css";

export const metadata = {
  title: { absolute: "Bedsheet Exchange Programme | ARIKA" },
  description: "Find out how to exchange an eligible ARIKA bedsheet for credit towards your next purchase.",
};

// Enquiry only. No order data is collected or sent by this page.
const enquiry = "Hi ARIKA! I'd like to exchange my ARIKA bedsheet. Could you confirm eligibility, the minimum usage period and the return process?";
const contact = "https://wa.me/917524888707?text=" + encodeURIComponent(enquiry);

const steps = [
  ["Buy your favourite", "Pick an ARIKA bedsheet that matches your vibe."],
  ["Make it yours", "Use it, enjoy it and make memories with it."],
  ["Request an exchange", "Visit our Exchange Programme page and submit your previous order details."],
  ["Get rewarded", "Once your bedsheet passes our exchange verification, receive eligible exchange credit for your next ARIKA purchase."],
];

const faqs = [
  ["Who can participate in the Exchange Programme?", "Customers who have purchased eligible bedsheets directly from ARIKA can participate."],
  ["When can I exchange my bedsheet?", "Exchange requests can be submitted after the minimum eligible usage period specified in our exchange policy."],
  ["Do I get cash in return?", "No. Approved exchange rewards are provided as store credit or discount coupons for eligible future purchases."],
  ["Does the condition of my bedsheet matter?", "Yes. All returned bedsheets are subject to inspection and verification."],
  ["Can I exchange a bedsheet purchased from another brand?", "Currently, this programme is only for eligible ARIKA bedsheets."],
  ["How will I receive my exchange reward?", "Once your exchange request is approved and the returned bedsheet is verified, your eligible reward will be shared with you."],
];

function ExchangeMark() {
  return (
    <svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 16a13 13 0 0 1 23-6l3 4m0-8v8h-8M31 20A13 13 0 0 1 8 26l-3-4m0 8v-8h8" />
    </svg>
  );
}

export default function ExchangePage() {
  return (
    <>
      <Navbar />
      <main className={s.page}>
        <header className={s.hero}>
          <div className={s.intro}>
            <p className={s.eyebrow}>The ARIKA Exchange Programme</p>
            <h1>One bedsheet out. <em>A new vibe in!</em></h1>
            <p>Your room changes. Your mood changes. Your vibe changes. So why stick to the same bedsheet forever?</p>
            <p>With ARIKA’s Exchange Programme, you can exchange your previously purchased ARIKA bedsheet and get rewards towards your next purchase.</p>
            <p>Because there’s always room for a new favourite!</p>
            <div className={s.actions}>
              <a className={s.button} href="#start">Exchange your bedsheet <span aria-hidden="true">↓</span></a>
              <a className={s.textLink} href="#how">How it works</a>
            </div>
          </div>
          <figure className={s.photo}>
            <Image src="/arika-exchange.png" width={1448} height={1086}
              sizes="(max-width: 850px) 90vw, (max-width: 1440px) 45vw, 625px"
              alt="A folded ARIKA anime bedsheet being packed for return beside a new brown and cream ARIKA checkerboard bedsheet."
              loading="eager" />
          </figure>
        </header>

        <section id="how" className={s.section} aria-labelledby="how-title">
          <h2 id="how-title">How does it work?</h2>
          <ol className={s.steps}>
            {steps.map(([title, copy], index) => (
              <li key={title}>
                <span aria-hidden="true">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
          <aside className={s.reward}>
            <ExchangeMark />
            <div>
              <h3>Your next vibe comes with a reward!</h3>
              <p>Your old ARIKA bedsheet can get you closer to your next favourite design. Exchange rewards will be calculated based on the applicable exchange policy and the condition of your bedsheet.</p>
            </div>
          </aside>
        </section>

        <section className={s.faq} aria-labelledby="faq-title">
          <h2 id="faq-title">Frequently asked <em>questions</em></h2>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>{q}<span aria-hidden="true" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="start" className={s.start} aria-labelledby="start-title">
          <p className={s.eyebrow}>Ready to switch things up?</p>
          <h2 id="start-title">Ready for your <em>next favourite?</em></h2>
          <p>Your room, your rules, your vibe. Let’s make room for something new!</p>
          <p className={s.hint}>Have your ARIKA order ID handy. Ask our team on WhatsApp about eligibility and return instructions before sending your bedsheet.</p>
          <a href={contact} className={s.button} target="_blank" rel="noopener noreferrer">
            Start your exchange on WhatsApp <span aria-hidden="true">↗</span>
          </a>
          <small>Opens a draft message. You decide when to send it.</small>
        </section>
      </main>
      <Footer />
    </>
  );
}
