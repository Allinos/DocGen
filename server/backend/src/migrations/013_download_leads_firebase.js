/** When each free download sign-up was last copied to Firebase (Firestore); empty = still to copy. */

export async function up(knex) {
  await knex.schema.alterTable('download_leads', (t) => {
    t.string('firebase_synced_at', 40).nullable();
  });
}

export async function down(knex) {
  await knex.schema.alterTable('download_leads', (t) => {
    t.dropColumn('firebase_synced_at');
  });
}
