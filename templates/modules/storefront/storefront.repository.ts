import type { LandingContent, LandingRecord } from "./landing-content.schema.js";
import type { ContactMessage } from "./storefront.validation.js";
export interface StorefrontRepository {
  saveMessage(input: ContactMessage): Promise<string>;
  subscribe(email: string): Promise<void>;
  getLanding(id: string): Promise<LandingRecord | null>;
  saveLanding(id: string, content: LandingContent, revision: number): Promise<LandingRecord | null>;
  publishLanding(id: string, revision: number): Promise<LandingRecord | null>;
}
