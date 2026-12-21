/**
 * Buying or renewing from inside the apps, and renewal reminders.
 *
 *  - purchase_handoffs: the app (desktop or the browser app) asks for a payment link for this device
 *    (POST /api/app/purchase-link). The website opens it at /pay/<id>; the payment it leads to keeps the id
 *    (payments.handoff_id); the app asks POST /api/app/purchase-status until that payment is paid and then gets the
 *    license activated on itself — no key to type, no sign-in. The id is random (128 bits) and only works together
 *    with the device id that asked for it.
 *  - license_reminders: one row per renewal email (stage: d30, d7, d1, a3, a14) and expiry date, so each is sent
 *    once, and again after a renewal moves the expiry date.
 */

export async function up(knex) {
  const mysql = knex.client.config.client === 'mysql2';
  const ts = (t, name) => (mysql ? t.string(name, 30) : t.timestamp(name, { useTz: true }));

  await knex.schema.createTable('purchase_handoffs', (t) => {
    t.string('id', 40).primary();
    t.string('source', 20).notNullable().defaultTo('desktop'); // desktop | web
    t.string('device_id', 80).notNullable();
    t.string('device_kind', 10).notNullable().defaultTo('desktop');
    t.string('device_name', 120).notNullable().defaultTo('');
    t.string('platform', 20).notNullable().defaultTo('');
    t.string('app_version', 20).notNullable().defaultTo('');
    t.integer('client_id').unsigned().nullable(); // known from the app's license or trial
    t.integer('license_id').unsigned().nullable(); // the license the app has now (a renewal)
    ts(t, 'created_at').notNullable();
    ts(t, 'opened_at').nullable();
    ts(t, 'claimed_at').nullable();
  });
  await knex.schema.alterTable('payments', (t) => {
    t.string('handoff_id', 40).nullable().index();
  });
  await knex.schema.createTable('license_reminders', (t) => {
    t.increments('id').primary();
    t.integer('license_id').unsigned().notNullable();
    t.string('stage', 10).notNullable();
    t.string('expires_at', 40).notNullable();
    ts(t, 'sent_at').notNullable();
    t.unique(['license_id', 'stage', 'expires_at']);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('license_reminders');
  await knex.schema.alterTable('payments', (t) => t.dropColumn('handoff_id'));
  await knex.schema.dropTableIfExists('purchase_handoffs');
}
