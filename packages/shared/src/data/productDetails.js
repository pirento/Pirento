// The longer story on each product's home page: more of what it does, who it
// is for, and which products go well with it. Only what is built today.

export const PRODUCT_DETAILS = {
  legal: {
    more: [
      {
        title: 'Compliance filings',
        body: 'Annual returns, ROC filings and changes to your company, each with its own price.',
      },
      {title: 'Trademarks', body: 'Trademark search, registration, objections and renewals handled by our team.'},
      {
        title: 'Track every step',
        body: 'Each order shows its status and our notes in your dashboard. Finished work gets a completion code (LGL-…) that anyone can check on Verify.',
      },
    ],
    audience: [
      {title: 'Founders', body: 'Register the company, get GST and keep the yearly filings on time.'},
      {title: 'Small businesses', body: 'Licences, registrations and notices without hunting for the right office.'},
      {title: 'Individuals', body: 'Agreements, affidavits, property papers and a lawyer to talk to.'},
    ],
    related: ['black', 'bharat-id', 'ai'],
  },
  black: {
    more: [
      {
        title: 'Every due date in one list',
        body: 'GSTR-1, GSTR-3B and the income tax return of each client, late ones first.',
      },
      {
        title: 'One bill a day',
        body: 'Work for clients adds up through the day and is taken from your wallet, or your bank through auto-pay.',
      },
      {title: 'Your name on the paper', body: 'Documents you make end with your “Drafted by” line and registration.'},
    ],
    audience: [
      {title: 'Chartered accountants', body: 'Clients’ books, GST returns and income tax in one place.'},
      {title: 'Advocates', body: 'Agreements, affidavits and legal notices drafted in the usual Indian format.'},
      {title: 'Tax professionals', body: 'GST and income tax work for many clients, with their due dates tracked.'},
    ],
    related: ['legal', 'capital', 'vault'],
  },
  green: {
    more: [
      {title: 'Trade to 0.01', body: 'Buy or sell part of a credit; every trade shows on your record at once.'},
      {title: 'From one tree to 500', body: 'Sponsor as many trees as you like in a single order.'},
      {title: 'Pay from your wallet', body: 'Or by card and UPI. The price per tree is set by the drive.'},
      {title: 'Gift a tree', body: 'Sponsor for someone else and tell us their name in the notes.'},
    ],
    audience: [
      {title: 'Individuals', body: 'Mark a birthday, a new job or a memory with trees on a drive.'},
      {title: 'Companies', body: 'Sponsor trees for your team or clients, and hold carbon credits in one account.'},
      {title: 'Schools and groups', body: 'Pool together for a drive and keep one shared record.'},
    ],
    related: ['giftox', 'one', 'intern'],
  },
  intern: {
    more: [
      {title: 'Skill breakdown', body: 'Your certificate shows how you scored in each skill area, not just a total.'},
      {title: 'Fair retakes', body: 'Missed the mark? A retake opens after 24 hours.'},
      {title: 'Free', body: 'No fee for the exam or the certificate.'},
    ],
    audience: [
      {title: 'Students', body: 'Show what you know before your first internship.'},
      {title: 'Career changers', body: 'Test yourself in a new field: web, data, marketing or design.'},
      {title: 'Recruiters', body: 'Check any certificate on its public page in seconds.'},
    ],
    related: ['bharat-id', 'ai', 'one'],
  },
  ai: {
    more: [
      {title: 'Hindi and English', body: 'Ask in Hindi, English or a mix of both; it answers the same way.'},
      {title: 'Straight to the service', body: 'When a Pirento service fits, the answer links to it with its price.'},
      {title: 'Your history, your call', body: 'Delete a conversation any time and it is gone from your account.'},
    ],
    audience: [
      {title: 'First-time founders', body: 'Find out which registration or licence you need before you pay for one.'},
      {title: 'Busy owners', body: 'Quick answers on GST, filings and paperwork between other work.'},
      {title: 'Anyone unsure', body: 'Describe your problem in your own words and get pointed the right way.'},
    ],
    related: ['legal', 'black', 'giftox'],
  },
  vault: {
    more: [
      {
        title: 'Fresh IV per item',
        body: 'Every record, password and file is sealed with its own random IV and an auth tag.',
      },
      {
        title: 'A ten-minute unlock',
        body: 'Your Bharat ID PIN opens the vault for ten minutes; five wrong tries lock it.',
      },
      {
        title: 'A log you can trust',
        body: 'Each action is chained to the one before by hash, so a changed entry shows.',
      },
      {title: 'Insurance claims', body: 'After a release, our team helps your nominee claim each policy you released.'},
    ],
    audience: [
      {title: 'Families', body: 'One place your nominee can rely on: accounts, policies, papers and wishes.'},
      {title: 'Investors', body: 'Mutual funds, stocks, ETFs and policies noted with their folios and numbers.'},
      {title: 'Anyone who lends', body: 'Money lent and owed, written down with who, how much and when.'},
    ],
    related: ['bharat-id', 'legal', 'black'],
  },
  one: {
    more: [
      {
        title: 'Every product counts',
        body: 'Your code works on orders across every Pirento site that sells a service.',
      },
      {title: 'Live status', body: 'See when a referred order is paid, in progress or done.'},
      {title: 'One click to start', body: 'No form to fill: join and your code is ready.'},
    ],
    audience: [
      {title: 'Consultants', body: 'Send clients to services you trust and keep track of them.'},
      {title: 'Community leaders', body: 'Share one link with your group.'},
      {title: 'Creators', body: 'Put your link where your audience already is.'},
    ],
    related: ['legal', 'black', 'giftox'],
  },
  capital: {
    more: [
      {
        title: 'Five risk stages',
        body: 'From very low to very high risk, and the stage for the very amount a shop is about to give.',
      },
      {
        title: 'Monthly bill, signed',
        body: 'Signed with your Bharat ID PIN and birth date, or Aadhaar eSign with an e-stamp on Digio for big amounts.',
      },
      {
        title: 'Wallet, then bank',
        body: 'Due bills are cut from your wallet, or through your bank’s eNACH mandate if it is short.',
      },
      {title: 'Insurance for big udhar', body: 'Above a set amount, a verified policy on your name is needed.'},
    ],
    audience: [
      {title: 'Shops', body: 'Kirana, medical, hardware: give udhar knowing who it is and what is safe.'},
      {title: 'Customers', body: 'Buy now at shops you trust and pay once a month.'},
      {title: 'Friends and family', body: 'Lend to people you know with a record both of you signed.'},
    ],
    related: ['black', 'legal', 'bharat-id'],
  },
  'bharat-id': {
    more: [
      {title: 'Saved as you go', body: 'Each of the seven steps saves on its own, so you can stop and come back.'},
      {
        title: 'Video KYC and eSign on Digio',
        body: 'A video KYC on Digio shows it is really you, and you sign your declaration with Aadhaar eSign.',
      },
      {title: 'Less kept, less at risk', body: 'Only the last 4 digits of your Aadhaar and bank account are stored.'},
      {title: 'Sign in with a PIN', body: 'Your Bharat ID, your 6-digit PIN and your date of birth open Pirento.'},
      {title: 'You decide who sees', body: 'Businesses ask first; you approve or stop them from your dashboard.'},
      {title: 'Keep it current', body: 'Moved or changed your number? Ask from your dashboard; our team checks it.'},
    ],
    audience: [
      {title: 'Pirento customers', body: 'One reviewed identity across every Pirento product.'},
      {title: 'Interns', body: 'Pair your certificate with a verified identity.'},
      {title: 'Anyone checking', body: 'Verify an ID on its public page with the number or QR.'},
    ],
    related: ['vault', 'intern', 'capital'],
  },
  giftox: {
    more: [
      {title: 'Up to 50 at once', body: 'Order up to 50 of the same box in one go for a team or event.'},
      {title: 'Any occasion', body: 'Festivals, welcomes, thank-yous and celebrations; tell us which at checkout.'},
      {title: 'Paid once', body: 'Pay from your wallet or by card and UPI; the box price is fixed.'},
    ],
    audience: [
      {title: 'HR teams', body: 'Welcome kits and festival boxes for everyone on the team.'},
      {title: 'Founders and sales', body: 'Thank a client with a box that arrives at their door.'},
      {title: 'Families and friends', body: 'Send a box to someone far away for their big day.'},
    ],
    related: ['green', 'one', 'ai'],
  },
};
