/**
 * ─────────────────────────────────────────────────────────────
 *  Donation / support details — the only place they live.
 * ─────────────────────────────────────────────────────────────
 *
 *  These details are shown publicly on the page. To change a number, edit
 *  `value`. To remove one option, delete its entry from `methods`. To hide the
 *  whole section, set `enabled: false`.
 *
 *  The page only displays these details and lets visitors copy them. Nothing
 *  is sent to any service, stored in the browser, or tracked, and the page
 *  never confirms that a donation was received.
 */

export interface DonationMethod {
  /** Stable key, also used for the card's colour accent. */
  id: 'bkash' | 'nagad' | 'dbbl'
  /** Provider name shown on the card. */
  name: string
  /** What the number is, shown above it. */
  label: string
  /** The number exactly as visitors should enter it (also what "Copy" copies). */
  value: string
  /** One short line on how to send the donation. */
  instruction: string
}

export const DONATION = {
  enabled: true,
  heading: 'Support Santal Dev',
  text: 'If this little Christmas experience made you smile, you can support my work with a small donation. Thank you for the kindness.',
  /** The button that opens the popup with the details below. */
  buttonLabel: 'Donate',
  dialogTitle: 'Send Money',
  dialogText: 'Choose a service, copy the number, and send your donation from your app.',
  safetyNote: 'Please double-check the number and recipient in your app before you send any money.',
  methods: [
    {
      id: 'bkash',
      name: 'bKash',
      label: 'Send Money number',
      value: '01320585642',
      instruction: 'Use “Send Money” in your bKash app to send your donation to this number.',
    },
    {
      id: 'nagad',
      name: 'Nagad',
      label: 'Send Money number',
      value: '01320585642',
      instruction: 'Use “Send Money” in your Nagad app to send your donation to this number.',
    },
    {
      id: 'dbbl',
      name: 'Dutch-Bangla Bank (DBBL)',
      label: 'Bank account number',
      value: '1721580090393',
      instruction: 'Send your donation to this DBBL account number by bank transfer.',
    },
  ] satisfies DonationMethod[],
} as const
