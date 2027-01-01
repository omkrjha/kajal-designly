import { useContent } from "@/features/content/contentStore";
import { useTitle } from "@/shared/useTitle";
import { ContactSection } from "./ContactSection";

export function ContactPage() {
  useTitle(`Contact, ${useContent().site.name}`);
  return <ContactSection heading="h1" top />;
}
