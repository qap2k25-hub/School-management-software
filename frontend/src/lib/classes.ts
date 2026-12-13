// Class-page keys (structural only). All class content — name, subjects,
// description, fee, group, payment info and every section list — lives
// in the database (ClassDetail + section tables, edited from
// /class-customize, read via /api/public/class-details). No institution
// values in code (user rule, 2026-12-13): a class with no DB row has no
// page, and an empty section is hidden.

export type ClassKey = 'five' | 'six' | 'seven' | 'eight' | 'nine' | 'ten';
