/**
 * shop/basket.tpl of media for a visitor without a session: the kernel keeps a basket per session, so without one the
 * basket is empty. A visitor with a session (who may have a basket) gets the PHP page. The form posts to the kernel
 * as media's does.
 */

import type { ReactElement } from 'react';
import { aliasHref } from '../lib.js';
import type { PageData } from '../types.js';

export function EmptyBasket({ page }: { page: PageData }): ReactElement {
  return (
    <>
      <header className="full-page-header text-center no-breadcrumbs">
        <div className="container">
          <h1 className="full-page-title">Basket</h1>
          <ol className="checkout-steps">
            <li className="selected active">1. Shopping basket</li>
            <li>2. Account information</li>
            <li>3. Confirm order</li>
          </ol>
        </div>
      </header>
      <div className="full-form-content shop-checkout">
        <div className="container">
          <form method="post" name="Basket" className="embed-form" action={aliasHref(page.prefix, 'shop/basket')}>
            <div className="alert alert-info">
              <h2>You have no products in your basket.</h2>
            </div>
            <div className="buttonblock clearfix">
              <input className="btn btn-secondary" type="submit" name="ContinueShoppingButton" value="Continue shopping" />
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
