/**
 * The Android app's payment links (source 'android'): the free account's name and mobile number, to fill in the
 * checkout so the buyer types nothing twice. Kept only on the hand-off (the order and the customer account get them
 * from the checkout form, as before).
 */

export async function up(knex) {
  await knex.schema.alterTable('purchase_handoffs', (t) => {
    t.string('contact_name', 120).notNullable().defaultTo('');
    t.string('contact_phone', 30).notNullable().defaultTo('');
  });
}

export async function down(knex) {
  await knex.schema.alterTable('purchase_handoffs', (t) => {
    t.dropColumn('contact_name');
    t.dropColumn('contact_phone');
  });
}
