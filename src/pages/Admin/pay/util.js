import moment from 'moment';
import { getRequest } from 'src/utils/platform/browser/device';

/** 判断当前页面是否为 Stripe 授权返回页。 */
export const isStripeAuthReturn = () => getRequest().stripeAuthReturn === '1';

/** 判断当前页面是否为 Stripe 支付返回页。 */
export const isStripePayReturn = () => getRequest().stripePayReturn === '1';

export const formatDate = date => (date ? moment(date).format('YYYY-MM-DD HH:mm:ss') : '-');
