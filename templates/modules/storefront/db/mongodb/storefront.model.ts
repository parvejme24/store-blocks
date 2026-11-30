import mongoose, { Schema } from "mongoose";
const messageSchema = new Schema({ name: String, email: String, subject: String, message: String }, { timestamps: true });
const subscriberSchema = new Schema({ email: { type: String, required: true, unique: true }, subscribedAt: { type: Date, default: Date.now } });
export const ContactMessageModel: mongoose.Model<mongoose.InferSchemaType<typeof messageSchema>> = mongoose.models.ContactMessage || mongoose.model("ContactMessage", messageSchema);
export const NewsletterSubscriberModel: mongoose.Model<mongoose.InferSchemaType<typeof subscriberSchema>> = mongoose.models.NewsletterSubscriber || mongoose.model("NewsletterSubscriber", subscriberSchema);

const landingSchema = new Schema({ key: { type: String, required: true, unique: true }, draft: { type: Schema.Types.Mixed, required: true }, published: { type: Schema.Types.Mixed, default: null }, revision: { type: Number, default: 1 } }, { timestamps: true });
export const LandingPageModel: mongoose.Model<mongoose.InferSchemaType<typeof landingSchema>> = mongoose.models.LandingPage || mongoose.model("LandingPage", landingSchema);
