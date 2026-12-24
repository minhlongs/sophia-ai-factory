/**
 * Tracking Link Submodule Index
 *
 * Layer: land/tracking
 */

export * from './types';
export * from './crypto-id';
export * from './link-ops';
export * from './click-ops';
export {
  extractCouponFromDestinationUrl,
  resolveCouponMicroBridgeDecision,
  type CouponMicroBridgeDecision,
} from './coupon-bridge-detector';
