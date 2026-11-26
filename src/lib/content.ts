// Only put FACTS here. Never invent amounts, dates, or prizes.

export type Track={title:string;description:string};
export type ScheduleItem={time:string;title:string};

export const content={
  about:'An inter-college hackathon for teams of 2 to 4 members. Registration is limited to the available team slots.',
  pitch:'An inter-college hackathon. Teams of 2 to 4. Only 20 teams.',
  marquee:'INTER-COLLEGE HACKATHON • TEAMS OF 2-4 • 20 TEAMS ONLY • REGISTRATION FEE ₹399 • LUMINA FORGE',
  // Organizer: fill this in to show the section.
  tracks:[] as Track[],
  // Organizer: fill this in to show the section.
  timeline:[] as ScheduleItem[],
  // Organizer: fill this in to show the section.
  schedule:[] as ScheduleItem[],
  // Organizer: edit to match your real rules.
  rules:[
    'Teams must have 2 to 4 members.',
    'Submit one registration per team.',
    'Team names and UTRs must be unique.',
    'A payment screenshot is required with registration.',
    'Payment approval follows organizer verification.',
    'Registration is limited to 20 teams.',
  ],
  // Organizer: edit to match your real rules.
  faq:[
    {q:'How many people can be on a team?',a:'A team must have 2 to 4 members.'},
    {q:'Can a team name or UTR be reused?',a:'No. Each team name and UTR must be unique.'},
    {q:'What is required for registration?',a:'Submit one registration per team, include the payment UTR, and upload the payment screenshot.'},
    {q:'When is payment approved?',a:'Payment approval follows organizer verification.'},
    {q:'Need help?',a:'Call or WhatsApp +91 63625 77739.'},
  ],
  contacts:[{name:'Lumina Forge Team',email:'gj47003@gmail.com',phone:'6362577739',phoneDisplay:'+91 63625 77739',tel:'tel:+916362577739',whatsapp:'https://wa.me/916362577739',community:'https://chat.whatsapp.com/DaXfqVC5GfyI4eCzleuOz9'}],
};
