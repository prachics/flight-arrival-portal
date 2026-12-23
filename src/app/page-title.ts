/** Page title: what this screen is, then the site name. */
export const pageTitle = (screen: string) => `${screen} – Flight Arrival Details`;

/** Here, not in the flight page, so the routes can name it without loading the page's code. */
export const FLIGHT_TITLE = pageTitle('Your arrival flight');
