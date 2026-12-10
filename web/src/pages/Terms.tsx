export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:pt-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Terms &amp; risk disclosure</h1>
      <p className="mt-2 rounded-sm border border-warning/40 bg-warning/10 p-3 text-sm">
        Draft template. Have qualified counsel review and adapt this text (including KYC/AML, refunds and liability) for your jurisdiction before launch.
      </p>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-base-content/85">
        <section>
          <h2 className="mb-1 font-semibold">How it works</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>You choose an amount of USDT and enter the BNB Smart Chain address that should receive it.</li>
            <li>We show the exact BNB to send, at a rate locked for a limited time, and our deposit address.</li>
            <li>You send the BNB, then submit your transaction hash.</li>
            <li>We manually verify your payment on-chain and send USDT (BEP-20) to your address. Delivery is not instant.</li>
          </ol>
        </section>
        <section>
          <h2 className="mb-1 font-semibold">Rates and amounts</h2>
          <p>Rates are based on public market prices minus our fee and are locked for the time shown on your order page. Payments confirmed after the quote expired may be re-priced at the then-current rate. Underpayments may be re-priced, completed after a top-up, or refunded minus network fees, at our discretion.</p>
        </section>
        <section>
          <h2 className="mb-1 font-semibold">Your responsibilities</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Send only BNB on BNB Smart Chain (BEP-20) to the address shown. Other assets or networks may be unrecoverable.</li>
            <li>Double-check your receiving address. Blockchain transfers are irreversible and we cannot recover funds sent to a wrong address you provided.</li>
            <li>Do not use an exchange deposit address unless you are certain it supports USDT on BNB Smart Chain.</li>
            <li>You are responsible for complying with laws and taxes that apply to you.</li>
          </ul>
        </section>
        <section>
          <h2 className="mb-1 font-semibold">About the USDT you receive</h2>
          <p>USDT on BNB Smart Chain is a bridged token (BSC-USD) issued on that network, not by Tether directly. Its value depends on the reserves behind it.</p>
        </section>
        <section>
          <h2 className="mb-1 font-semibold">Staying safe</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>We never ask for your seed phrase, private keys or wallet connections.</li>
            <li>Verify the deposit address on your order page against the footer of this site and our official support channel. Bookmark this site; beware of look-alike domains.</li>
            <li>We may request additional verification for large or unusual orders, and may decline or cancel orders at our discretion.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
