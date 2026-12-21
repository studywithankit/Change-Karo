import {Schema} from "@/components/Public"
import {meta,origin} from "@/lib/site"
import Find from "@/components/Find"
export const metadata=meta("/","Free PDF tools and student document preparation","Merge, edit and convert PDFs, or prepare photos, signatures and certificates for online applications with free browser tools.")
import Hero from "@/components/Hero";
import { FAQ, HowItWorks, PopularTools, ToolDirectory, WhyUs } from "@/components/Sections";

export default function HomePage() {
  return (
    <>
      <Schema data={{"@type":"WebSite",name:"ChangeKaro",url:origin}}/>
      <Schema data={{"@type":"Organization",name:"ChangeKaro",url:origin,logo:origin+"/ck-512.png"}}/>
      <Hero />
      <Find/>
      <PopularTools />
      <ToolDirectory />
      <nav className="st st-links" aria-label="Planning"><a href="/topics">Browse document tasks and troubleshooting</a><a href="/file-size-calculator">Calculate an upload limit</a></nav><HowItWorks />
      <WhyUs />
      <FAQ />
    </>
  );
}
