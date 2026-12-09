import mongoose from "mongoose";
import { Schema } from "mongoose";
import { IUrl } from "../types/mongo_types.js";




const urlSchema: Schema = new Schema<IUrl>(
    {
        originalUrl: {
            type: String,
            required: true
        },
        shortId: {
            type: String,
            required: true,
            unique: true
        },
        clicks: {
            type: Number,
            default: 0
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: false
        },
        expiresAt: {
            type: Date,
            required: true
        },
        deletedAt: {
            type: Date,
            default: null
        },
        clicksByDate: {
            type: Map,
            of: Number,
            default: {}
        },
    },
    { timestamps: true }
);

urlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); //Auto-delete expired documents
urlSchema.index({ createdAt: -1 });
urlSchema.index({ clicks: -1 });
// Partial indexes exclude soft-deleted tombstones (deletedAt !== null) so active queries never scan deleted rows
urlSchema.index(
  { userId: 1, clicks: -1, _id: -1 },
  { name: "userId_active_clicks_desc", partialFilterExpression: { deletedAt: null } }
);
urlSchema.index(
  { userId: 1, _id: -1 },
  { name: "userId_active_id_desc", partialFilterExpression: { deletedAt: null } }
);
urlSchema.index(
  { userId: 1, expiresAt: 1, _id: -1 },
  { name: "userId_active_expiresAt", partialFilterExpression: { deletedAt: null } }
);

export const UrlModel = mongoose.model<IUrl>("Url", urlSchema);
