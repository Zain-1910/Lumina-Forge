import type {Metadata} from 'next';
import {Inter,Bricolage_Grotesque,JetBrains_Mono} from 'next/font/google';
import './globals.css';

const inter=Inter({subsets:['latin'],variable:'--font-inter'});
const display=Bricolage_Grotesque({subsets:['latin'],weight:['700','800'],variable:'--font-display'});
const mono=JetBrains_Mono({subsets:['latin'],variable:'--font-mono'});
export const metadata:Metadata={metadataBase:new URL(process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:'http://localhost:3000'),title:'Lumina Forge | Inter-College Hackathon',description:'Inter-College Hackathon for teams of 2 to 4.',icons:{icon:[{url:'/favicon.svg',type:'image/svg+xml'},{url:'/favicon.ico'}]},openGraph:{title:'Lumina Forge | Inter-College Hackathon',description:'Inter-College Hackathon for teams of 2 to 4.',siteName:'Lumina Forge',type:'website',locale:'en_IN',images:[{url:'/og-image.svg',width:1200,height:630,alt:'Lumina Forge Inter-College Hackathon'}]}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body className={`${inter.variable} ${display.variable} ${mono.variable}`}>{children}</body></html>}
