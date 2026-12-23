/**
 * Free download sign-ups: the name, email and mobile number a visitor gives on /free-download before the trial
 * installer is handed out (one row per email; a repeat download updates it and counts it).
 */

export async function up(knex) {
  await knex.schema.createTable('download_leads', (t) => {
    t.increments('id').primary();
    t.string('name', 120).notNullable();
    t.string('email', 190).notNullable().unique();
    t.string('phone', 30).notNullable();
    t.string('platform', 20).notNullable();
    t.string('partner_code', 40).notNullable().defaultTo('');
    t.string('ip', 64).notNullable().defaultTo('');
    t.integer('downloads').notNullable().defaultTo(1);
    t.string('created_at', 40).notNullable();
    t.string('last_download_at', 40).notNullable();
  });
}

export async function down(knex) {
  await knex.schema.dropTable('download_leads');
}
