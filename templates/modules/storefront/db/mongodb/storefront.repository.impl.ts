import type { LandingContent } from "./landing-content.schema.js";
import { ContactMessageModel, NewsletterSubscriberModel, LandingPageModel } from "./storefront.model.js";
import type { StorefrontRepository } from "./storefront.repository.js";
const toLanding = (doc: { draft: unknown; published?: unknown; revision?: number }) => ({ content: doc.draft as LandingContent, published: (doc.published ?? null) as LandingContent | null, revision: doc.revision ?? 1 });
export const storefrontRepository: StorefrontRepository = {
  async getLanding(id) {
    const doc = await LandingPageModel.findOne({ key: id });
    return doc ? toLanding(doc) : null;
  },
  async saveLanding(id, content, revision) {
    try {
      const doc = await LandingPageModel.findOneAndUpdate({ key: id, revision }, { $set: { draft: content }, $inc: { revision: 1 } }, { new: true, upsert: revision === 0, setDefaultsOnInsert: false });
      return doc ? toLanding(doc) : null;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return null;
      throw error;
    }
  },
  async publishLanding(id, revision) {
    const doc = await LandingPageModel.findOneAndUpdate({ key: id, revision }, [{ $set: { published: "$draft", revision: { $add: ["$revision", 1] }, updatedAt: new Date() } }], { new: true });
    return doc ? toLanding(doc) : null;
  },
  async saveMessage(input) {
    const doc = await ContactMessageModel.create(input);
    return String(doc._id);
  },
  async subscribe(email) {
    try {
      await NewsletterSubscriberModel.updateOne({ email }, { $setOnInsert: { email, subscribedAt: new Date() } }, { upsert: true });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
};
