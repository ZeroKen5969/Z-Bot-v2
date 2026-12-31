import moment from "moment-timezone";

const TIMEZONE = "Asia/Taipei";

/** 以台灣時間計算的日期工具 */
export default {
    now: () => moment.tz(TIMEZONE),

    parse: (time: number) => moment.tz(time, TIMEZONE),

    parseDate: (date: string) => moment.tz(date, "YYYY-MM-DD", TIMEZONE),

    isToday: (time: number) => moment.tz(time, TIMEZONE).isSame(moment.tz(TIMEZONE), "day"),
};
