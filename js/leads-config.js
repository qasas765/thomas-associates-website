/* Lead database settings (Supabase).
   Leave both values empty and the contact form works exactly as before:
   it just emails Darrell through Web3Forms. Once both values are filled in,
   every contact form submission is ALSO saved to the "leads" table.
   The anon/publishable key is designed to be public; the table's security
   rules only allow it to ADD rows, never read, change, or delete them. */
window.TA_LEADS = {
  supabaseUrl: "https://sncyymvppmmtmyjivcqu.supabase.co", // e.g. "https://abcdxyzcompany.supabase.co"
  supabaseKey: "sb_publishable_GKcciWTOkjJ-8JldHPZwaQ_yfcfB7A7" // the "anon" key or "publishable" key (NOT the service_role / secret key)
};
