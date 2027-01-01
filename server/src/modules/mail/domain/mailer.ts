export interface Letter {
  to: string;
  subject: string;
  /** Paragraphs. */
  text: string[];
  button?: { text: string; link: string };
  /** Where an answer goes. */
  replyTo?: string;
  /** The same id never goes out twice within a day, even if it is sent again after a lost connection. */
  id: string;
}

/** A company that sends email. To use another one, write one more of these. */
export interface Mailer { /** Throws if the letter could not be handed over. */ send(letter: Letter): Promise<void> }
