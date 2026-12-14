import { LEGAL_CONTACT_EMAIL } from "@/utils/constants";

export default function ContactEmail() {
    return <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;
}
