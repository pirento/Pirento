// A message the owner leaves for a nominee, sealed and opened only on the release page (to one nominee, or 'all').
// It may point at a file in the vault (a video or voice note), which then goes to that nominee with the message.
import mongoose from 'mongoose';

export const VaultMessage = mongoose.model(
  'VaultMessage',
  new mongoose.Schema(
    {
      userId: {type: String, required: true, index: true},
      to: {type: String, required: true}, // a Person id, 'bharat-id' or 'all'
      title: {type: String, required: true, maxlength: 120},
      body: {iv: Buffer, tag: Buffer, data: Buffer}, // sealed text
      fileId: String,
    },
    {timestamps: true},
  ),
);
