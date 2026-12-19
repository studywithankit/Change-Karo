import Hero from "@/components/Hero";
import { FAQ, HowItWorks, PopularTools, ToolDirectory, WhyUs } from "@/components/Sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <PopularTools />
      <ToolDirectory />
      <HowItWorks />
      <WhyUs />
      <FAQ />
    </>
  );
}
