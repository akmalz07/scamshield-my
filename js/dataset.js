/**
 * ScamShield MY — Shared 180-row Malaysia DuitNow/FPX dataset + Client-Side Fraud, Benford & ROC Engine.
 * Synchronized 1:1 with data/malaysia_fpx_transactions.csv and scam_lab/analytics.py.
 */

const RAW_CSV = `tx_id,timestamp,hour_of_day,sender_acct,receiver_acct,bank,rail,city,amount_rm,tx_velocity_1h,new_device,ip_geo_mismatch,receiver_fan_in,account_age_days,risk_score,is_fraud,scam_type
TXN-1057,2026-03-01 05:56,5,CUST-2025,MERCH-0162,Maybank,DuitNow QR,Kuala Lumpur,1693.86,2,0,0,3,1967,23.5,0,Legitimate
TXN-1085,2026-03-01 07:04,7,CUST-2057,MERCH-0104,GXBank,DuitNow QR,Pulau Pinang,9794.24,1,0,0,1,400,20.0,0,Legitimate
TXN-1127,2026-03-01 08:13,8,CUST-2069,MERCH-0160,RHB,TNG eWallet,Kuala Lumpur,980.25,3,0,0,1,2042,15.0,0,Legitimate
TXN-1141,2026-03-01 08:56,8,CUST-2035,MERCH-0163,Maybank,DuitNow QR,Kuching,28.35,1,0,0,1,1277,6.0,0,Legitimate
TXN-1043,2026-03-01 09:23,9,CUST-2006,MERCH-0161,Maybank,DuitNow Transfer,Kuala Lumpur,1091.99,1,0,0,1,1160,6.0,0,Legitimate
TXN-1029,2026-03-01 09:29,9,CUST-2028,MERCH-0120,RHB,JomPAY,Kuching,16.89,1,0,0,2,901,10.0,0,Legitimate
TXN-1099,2026-03-01 09:38,9,CUST-2051,MERCH-0149,GXBank,DuitNow QR,Ipoh,230.77,1,0,0,1,303,6.0,0,Legitimate
TXN-1071,2026-03-01 11:22,11,CUST-2032,MERCH-0149,Public Bank,DuitNow Transfer,Kuala Lumpur,152.58,1,0,0,2,865,10.0,0,Legitimate
TXN-1113,2026-03-01 16:30,16,CUST-2043,MERCH-0113,RHB,TNG eWallet,Pulau Pinang,1314.03,1,0,0,3,590,19.0,0,Legitimate
TXN-1015,2026-03-01 17:27,17,CUST-2054,MERCH-0141,Hong Leong,DuitNow Transfer,Kota Kinabalu,1281.43,1,0,0,2,728,10.0,0,Legitimate
TXN-1001,2026-03-01 20:05,20,CUST-2006,MERCH-0135,TNG eWallet,DuitNow QR,Shah Alam,55.81,3,0,0,1,1391,15.0,0,Legitimate
TXN-1002,2026-03-02 00:42,0,CUST-2061,MERCH-0117,Hong Leong,JomPAY,Johor Bahru,576.95,3,0,0,1,576,23.0,0,Legitimate
TXN-1142,2026-03-02 04:42,4,CUST-2044,MERCH-0150,Public Bank,TNG eWallet,Kota Kinabalu,17.49,1,0,0,1,470,14.0,0,Legitimate
TXN-1058,2026-03-02 08:04,8,CUST-2094,MERCH-0122,Hong Leong,JomPAY,Kota Kinabalu,300.73,1,1,0,1,1555,22.0,0,Legitimate
TXN-1072,2026-03-02 09:11,9,CUST-2011,MERCH-0113,Maybank,FPX Online,Pulau Pinang,339.36,4,0,0,1,1236,19.5,0,Legitimate
TXN-1100,2026-03-02 09:34,9,CUST-2094,MERCH-0143,Hong Leong,DuitNow Transfer,Ipoh,557.29,2,0,0,3,609,23.5,0,Legitimate
TXN-1128,2026-03-02 10:00,10,CUST-2033,MERCH-0118,GXBank,TNG eWallet,Pulau Pinang,390.92,1,0,0,1,431,6.0,0,Legitimate
TXN-1044,2026-03-02 11:54,11,CUST-2012,MERCH-0155,TNG eWallet,TNG eWallet,Shah Alam,381.35,1,0,0,1,1792,6.0,0,Legitimate
TXN-1030,2026-03-02 17:27,17,CUST-2035,MERCH-0130,Public Bank,FPX Online,Kota Kinabalu,283.56,1,0,0,1,1403,6.0,0,Legitimate
TXN-1114,2026-03-02 18:33,18,CUST-2035,MERCH-0116,RHB,FPX Online,Pulau Pinang,19.04,1,0,0,1,402,6.0,0,Legitimate
TXN-1086,2026-03-02 20:35,20,CUST-2069,MERCH-0122,Hong Leong,TNG eWallet,Kuching,279.38,1,1,0,1,2026,22.0,0,Legitimate
TXN-1016,2026-03-02 21:12,21,CUST-2077,MERCH-0139,Maybank,TNG eWallet,Kota Kinabalu,172.17,1,0,0,1,845,6.0,0,Legitimate
TXN-1166,2026-03-03 01:41,1,VICT-9020,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,19800.0,7,1,1,7,9,99.0,1,Macau Impersonation
TXN-1087,2026-03-03 06:29,6,CUST-2013,MERCH-0117,RHB,FPX Online,Johor Bahru,3412.59,1,0,0,1,1713,6.0,0,Legitimate
TXN-1003,2026-03-03 07:42,7,CUST-2067,MERCH-0126,RHB,DuitNow Transfer,Kuala Lumpur,11.35,2,0,0,1,424,10.5,0,Legitimate
TXN-1017,2026-03-03 08:26,8,CUST-2092,MERCH-0151,Public Bank,FPX Online,Shah Alam,323.93,1,0,0,1,1474,6.0,0,Legitimate
TXN-1073,2026-03-03 08:38,8,CUST-2013,MERCH-0109,GXBank,DuitNow QR,Kuching,151.59,3,0,0,1,127,15.0,0,Legitimate
TXN-1101,2026-03-03 09:17,9,CUST-2059,MERCH-0106,Public Bank,DuitNow QR,Kuching,14.6,1,0,0,1,1075,6.0,0,Legitimate
TXN-1115,2026-03-03 10:52,10,CUST-2079,MERCH-0123,Maybank,JomPAY,Kuching,4996.82,1,0,0,1,1469,20.0,0,Legitimate
TXN-1129,2026-03-03 10:57,10,CUST-2094,MERCH-0157,RHB,TNG eWallet,Kuala Lumpur,87.05,1,0,0,1,642,6.0,0,Legitimate
TXN-1143,2026-03-03 13:30,13,CUST-2055,MERCH-0134,Public Bank,DuitNow Transfer,Ipoh,76.97,1,0,0,1,1569,6.0,0,Legitimate
TXN-1059,2026-03-03 14:31,14,CUST-2050,MERCH-0112,RHB,JomPAY,Shah Alam,1541.67,4,1,0,2,44,44.5,0,Legitimate
TXN-1031,2026-03-03 18:17,18,CUST-2013,MERCH-0164,TNG eWallet,JomPAY,Kota Kinabalu,445.81,1,1,0,1,809,22.0,0,Legitimate
TXN-1045,2026-03-03 19:10,19,CUST-2055,MERCH-0159,GXBank,DuitNow QR,Kuching,16.62,1,0,0,2,1596,10.0,0,Legitimate
TXN-1157,2026-03-04 02:18,2,VICT-9011,MULE-7729,CIMB,FPX Online,Shah Alam,9480.0,8,1,1,7,18,99.0,1,APK Phishing Takeover
TXN-1018,2026-03-04 03:17,3,CUST-2071,MERCH-0105,TNG eWallet,JomPAY,Ipoh,341.79,3,0,0,1,487,23.0,0,Legitimate
TXN-1144,2026-03-04 06:18,6,CUST-2082,MERCH-0137,Public Bank,DuitNow Transfer,Kuala Lumpur,795.07,1,1,0,1,858,22.0,0,Legitimate
TXN-1102,2026-03-04 07:02,7,CUST-2066,MERCH-0156,TNG eWallet,DuitNow QR,Pulau Pinang,188.94,1,0,0,1,1195,6.0,0,Legitimate
TXN-1060,2026-03-04 08:10,8,CUST-2003,MERCH-0145,Maybank,FPX Online,Kota Kinabalu,450.48,1,0,0,1,309,6.0,0,Legitimate
TXN-1074,2026-03-04 08:40,8,CUST-2077,MERCH-0124,Maybank,DuitNow Transfer,Johor Bahru,164.36,2,0,0,2,818,14.5,0,Legitimate
TXN-1147,2026-03-04 09:07,9,VICT-9001,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,9850.0,8,1,1,8,12,99.0,1,Mule Layering
TXN-1046,2026-03-04 09:19,9,CUST-2026,MERCH-0115,GXBank,DuitNow Transfer,Johor Bahru,144.05,3,0,0,2,1633,19.0,0,Legitimate
TXN-1032,2026-03-04 09:22,9,CUST-2043,MERCH-0154,GXBank,TNG eWallet,Ipoh,206.0,1,0,0,1,387,6.0,0,Legitimate
TXN-1130,2026-03-04 10:58,10,CUST-2037,MERCH-0151,Public Bank,TNG eWallet,Kuala Lumpur,108.82,4,1,1,2,19,64.5,0,Legitimate
TXN-1004,2026-03-04 12:04,12,CUST-2088,MERCH-0139,RHB,DuitNow QR,Kuala Lumpur,43.47,1,0,1,1,791,20.0,0,Legitimate
TXN-1170,2026-03-04 13:57,13,VICT-9024,MULE-5504,TNG eWallet,TNG eWallet,Pulau Pinang,4920.0,9,0,0,6,24,83.0,1,Job-Task Scam
TXN-1153,2026-03-04 14:47,14,VICT-9007,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,9890.0,9,1,1,8,12,99.0,1,Mule Layering
TXN-1179,2026-03-04 19:22,19,VICT-9033,MULE-4490,RHB,DuitNow QR,Kota Kinabalu,3950.0,7,1,0,6,52,83.0,1,E-Commerce Mule
TXN-1116,2026-03-04 20:59,20,CUST-2067,MERCH-0129,RHB,DuitNow Transfer,Ipoh,17.21,1,0,0,1,454,6.0,0,Legitimate
TXN-1088,2026-03-04 21:29,21,CUST-2025,MERCH-0160,RHB,DuitNow Transfer,Johor Bahru,215.07,1,0,0,1,331,6.0,0,Legitimate
TXN-1103,2026-03-05 07:44,7,CUST-2041,MERCH-0129,Public Bank,JomPAY,Kuching,811.92,1,0,0,1,1301,6.0,0,Legitimate
TXN-1075,2026-03-05 09:28,9,CUST-2017,MERCH-0112,Maybank,TNG eWallet,Pulau Pinang,885.48,1,0,0,1,2059,6.0,0,Legitimate
TXN-1019,2026-03-05 10:40,10,CUST-2029,MERCH-0120,TNG eWallet,TNG eWallet,Kuching,474.31,1,0,0,1,239,6.0,0,Legitimate
TXN-1089,2026-03-05 12:04,12,CUST-2012,MERCH-0139,Hong Leong,JomPAY,Kuala Lumpur,6010.04,1,0,0,1,644,10.0,0,Legitimate
TXN-1145,2026-03-05 13:17,13,CUST-2031,MERCH-0109,GXBank,DuitNow QR,Pulau Pinang,332.35,3,0,0,1,1763,15.0,0,Legitimate
TXN-1005,2026-03-05 13:29,13,CUST-2030,MERCH-0109,Hong Leong,TNG eWallet,Kuala Lumpur,880.49,1,0,0,1,1345,6.0,0,Legitimate
TXN-1131,2026-03-05 15:03,15,CUST-2078,MERCH-0122,RHB,JomPAY,Ipoh,626.5,1,0,0,1,1498,6.0,0,Legitimate
TXN-1047,2026-03-05 17:39,17,CUST-2004,MERCH-0119,TNG eWallet,DuitNow QR,Johor Bahru,211.51,1,0,0,3,996,19.0,0,Legitimate
TXN-1061,2026-03-05 19:49,19,CUST-2015,MERCH-0118,Maybank,TNG eWallet,Kuala Lumpur,68.18,2,0,0,1,1246,10.5,0,Legitimate
TXN-1117,2026-03-05 19:51,19,CUST-2076,MERCH-0158,Maybank,DuitNow QR,Kuala Lumpur,969.92,1,1,0,1,1186,22.0,0,Legitimate
TXN-1033,2026-03-05 20:21,20,CUST-2027,MERCH-0159,Hong Leong,DuitNow QR,Kota Kinabalu,97.57,1,0,0,1,1716,6.0,0,Legitimate
TXN-1167,2026-03-05 22:20,22,VICT-9021,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,12400.0,4,1,1,7,9,98.5,1,Macau Impersonation
TXN-1146,2026-03-06 05:48,5,CUST-2043,MERCH-0154,Maybank,DuitNow Transfer,Kuala Lumpur,155.42,2,0,0,2,1367,14.5,0,Legitimate
TXN-1006,2026-03-06 09:58,9,CUST-2092,MERCH-0103,CIMB,JomPAY,Shah Alam,36.48,3,1,0,1,1110,31.0,0,Legitimate
TXN-1104,2026-03-06 10:43,10,CUST-2092,MERCH-0110,GXBank,JomPAY,Shah Alam,417.02,6,1,1,4,66,85.0,0,Legitimate
TXN-1118,2026-03-06 11:29,11,CUST-2050,MERCH-0147,TNG eWallet,TNG eWallet,Kuching,2054.55,1,0,0,1,484,6.0,0,Legitimate
TXN-1180,2026-03-06 12:23,12,VICT-9034,MULE-4490,RHB,DuitNow QR,Kota Kinabalu,1480.0,7,1,1,6,52,93.0,1,E-Commerce Mule
TXN-1154,2026-03-06 12:39,12,VICT-9008,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,7450.0,9,1,1,8,12,99.0,1,Mule Layering
TXN-1132,2026-03-06 13:06,13,CUST-2006,MERCH-0132,RHB,FPX Online,Kuala Lumpur,17.57,1,0,0,2,744,10.0,0,Legitimate
TXN-1171,2026-03-06 14:37,14,VICT-9025,MULE-5504,TNG eWallet,TNG eWallet,Pulau Pinang,3880.0,6,1,0,6,24,89.0,1,Job-Task Scam
TXN-1034,2026-03-06 16:05,16,CUST-2060,MERCH-0127,Hong Leong,FPX Online,Kuching,618.77,2,0,0,3,2051,23.5,0,Legitimate
TXN-1048,2026-03-06 17:25,17,CUST-2019,MERCH-0129,Public Bank,TNG eWallet,Pulau Pinang,55.21,3,0,0,1,1744,15.0,0,Legitimate
TXN-1090,2026-03-06 18:04,18,CUST-2033,MERCH-0116,RHB,DuitNow QR,Kota Kinabalu,146.4,1,0,0,1,1251,6.0,0,Legitimate
TXN-1076,2026-03-06 19:04,19,CUST-2082,MERCH-0109,Public Bank,JomPAY,Kota Kinabalu,506.13,1,0,0,1,996,6.0,0,Legitimate
TXN-1148,2026-03-06 20:58,20,VICT-9002,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,9720.0,6,1,1,8,12,99.0,1,Mule Layering
TXN-1062,2026-03-06 21:31,21,CUST-2084,MERCH-0133,CIMB,DuitNow Transfer,Pulau Pinang,967.08,1,0,0,1,163,6.0,0,Legitimate
TXN-1020,2026-03-06 22:50,22,CUST-2061,MERCH-0140,CIMB,FPX Online,Kuching,18.29,1,0,0,1,1243,6.0,0,Legitimate
TXN-1158,2026-03-06 23:02,23,VICT-9012,MULE-7729,CIMB,FPX Online,Shah Alam,4980.0,9,1,1,7,18,99.0,1,APK Phishing Takeover
TXN-1077,2026-03-07 10:06,10,CUST-2056,MERCH-0114,TNG eWallet,FPX Online,Johor Bahru,416.89,2,0,0,1,1761,10.5,0,Legitimate
TXN-1105,2026-03-07 10:17,10,CUST-2072,MERCH-0101,Maybank,DuitNow Transfer,Kuala Lumpur,417.94,4,0,0,1,135,19.5,0,Legitimate
TXN-1133,2026-03-07 11:34,11,CUST-2044,MERCH-0150,Hong Leong,JomPAY,Pulau Pinang,38.55,1,0,0,2,1097,10.0,0,Legitimate
TXN-1035,2026-03-07 11:36,11,CUST-2024,MERCH-0130,RHB,DuitNow QR,Johor Bahru,152.18,1,0,1,2,211,24.0,0,Legitimate
TXN-1021,2026-03-07 12:31,12,CUST-2023,MERCH-0111,Public Bank,DuitNow QR,Kota Kinabalu,4950.44,2,0,0,1,1428,24.5,0,Legitimate
TXN-1049,2026-03-07 15:37,15,CUST-2045,MERCH-0113,GXBank,DuitNow QR,Johor Bahru,66.98,1,0,0,1,1079,6.0,0,Legitimate
TXN-1091,2026-03-07 16:23,16,CUST-2037,MERCH-0107,Hong Leong,DuitNow QR,Ipoh,27.6,3,0,0,1,1396,15.0,0,Legitimate
TXN-1007,2026-03-07 18:33,18,CUST-2011,MERCH-0150,Public Bank,FPX Online,Johor Bahru,6137.72,1,0,0,1,1897,10.0,0,Legitimate
TXN-1063,2026-03-07 19:19,19,CUST-2044,MERCH-0123,TNG eWallet,TNG eWallet,Kota Kinabalu,557.63,4,0,0,1,178,19.5,0,Legitimate
TXN-1119,2026-03-07 21:41,21,CUST-2018,MERCH-0113,TNG eWallet,JomPAY,Pulau Pinang,494.1,2,0,0,1,1167,10.5,0,Legitimate
TXN-1168,2026-03-07 22:20,22,VICT-9022,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,9680.0,6,1,0,7,9,99.0,1,Macau Impersonation
TXN-1162,2026-03-07 22:52,22,VICT-9016,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,18500.0,9,1,0,7,9,93.0,1,Macau Impersonation
TXN-1050,2026-03-08 05:37,5,CUST-2059,MERCH-0162,Hong Leong,DuitNow Transfer,Shah Alam,75.28,1,0,0,2,2084,10.0,0,Legitimate
TXN-1064,2026-03-08 07:42,7,CUST-2001,MERCH-0140,CIMB,TNG eWallet,Johor Bahru,994.19,1,0,0,1,380,6.0,0,Legitimate
TXN-1008,2026-03-08 08:29,8,CUST-2068,MERCH-0136,GXBank,DuitNow Transfer,Ipoh,678.02,1,0,0,1,365,6.0,0,Legitimate
TXN-1134,2026-03-08 11:26,11,CUST-2074,MERCH-0156,CIMB,FPX Online,Kuala Lumpur,154.62,1,0,1,2,629,24.0,0,Legitimate
TXN-1175,2026-03-08 11:34,11,VICT-9029,MULE-4490,RHB,DuitNow QR,Kota Kinabalu,950.0,3,0,0,2,52,24.0,1,E-Commerce Mule
TXN-1036,2026-03-08 11:38,11,CUST-2047,MERCH-0133,GXBank,TNG eWallet,Shah Alam,148.83,1,0,0,1,1104,6.0,0,Legitimate
TXN-1120,2026-03-08 16:11,16,CUST-2070,MERCH-0152,GXBank,JomPAY,Pulau Pinang,25.29,1,1,1,1,556,36.0,0,Legitimate
TXN-1022,2026-03-08 17:08,17,CUST-2074,MERCH-0106,RHB,TNG eWallet,Kota Kinabalu,110.08,3,0,0,1,748,15.0,0,Legitimate
TXN-1078,2026-03-08 20:04,20,CUST-2075,MERCH-0140,CIMB,JomPAY,Kota Kinabalu,263.37,4,1,1,3,73,67.5,0,Legitimate
TXN-1172,2026-03-08 20:24,20,VICT-9026,MULE-5504,TNG eWallet,TNG eWallet,Pulau Pinang,4960.0,6,0,1,6,24,97.0,1,Job-Task Scam
TXN-1149,2026-03-08 20:57,20,VICT-9003,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,9940.0,6,1,1,8,12,99.0,1,Mule Layering
TXN-1092,2026-03-08 21:46,21,CUST-2092,MERCH-0114,CIMB,DuitNow QR,Kuala Lumpur,363.51,1,0,0,1,1737,6.0,0,Legitimate
TXN-1106,2026-03-08 22:02,22,CUST-2057,MERCH-0107,CIMB,JomPAY,Shah Alam,363.47,1,0,0,1,341,6.0,0,Legitimate
TXN-1159,2026-03-08 22:51,22,VICT-9013,MULE-7729,CIMB,FPX Online,Shah Alam,9760.0,5,1,1,7,18,99.0,1,APK Phishing Takeover
TXN-1163,2026-03-09 02:37,2,VICT-9017,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,24800.0,8,1,1,7,9,99.0,1,Macau Impersonation
TXN-1065,2026-03-09 03:38,3,CUST-2042,MERCH-0157,GXBank,DuitNow Transfer,Ipoh,115.06,1,1,0,1,1823,30.0,0,Legitimate
TXN-1009,2026-03-09 09:00,9,CUST-2024,MERCH-0104,Public Bank,FPX Online,Johor Bahru,1878.62,1,0,0,2,1492,10.0,0,Legitimate
TXN-1079,2026-03-09 09:26,9,CUST-2027,MERCH-0157,CIMB,DuitNow QR,Ipoh,655.55,1,0,0,2,653,10.0,0,Legitimate
TXN-1093,2026-03-09 10:43,10,CUST-2007,MERCH-0109,Public Bank,TNG eWallet,Kuala Lumpur,3071.84,1,0,0,1,1826,6.0,0,Legitimate
TXN-1037,2026-03-09 11:32,11,CUST-2083,MERCH-0139,RHB,JomPAY,Kuala Lumpur,5399.93,1,1,0,1,1598,26.0,0,Legitimate
TXN-1107,2026-03-09 13:14,13,CUST-2068,MERCH-0113,RHB,TNG eWallet,Ipoh,14.53,1,0,0,1,1541,6.0,0,Legitimate
TXN-1121,2026-03-09 15:21,15,CUST-2009,MERCH-0126,GXBank,DuitNow QR,Kuala Lumpur,52.21,1,0,0,2,189,10.0,0,Legitimate
TXN-1135,2026-03-09 15:34,15,CUST-2015,MERCH-0101,Maybank,JomPAY,Kota Kinabalu,1409.82,1,0,0,1,301,6.0,0,Legitimate
TXN-1051,2026-03-09 20:08,20,CUST-2078,MERCH-0116,TNG eWallet,DuitNow QR,Kuching,13.92,1,0,1,1,265,20.0,0,Legitimate
TXN-1023,2026-03-09 21:33,21,CUST-2034,MERCH-0140,Maybank,JomPAY,Kuching,1661.77,4,0,0,1,1241,19.5,0,Legitimate
TXN-1122,2026-03-10 06:45,6,CUST-2061,MERCH-0110,TNG eWallet,DuitNow Transfer,Shah Alam,2052.8,1,0,0,1,1589,6.0,0,Legitimate
TXN-1108,2026-03-10 07:06,7,CUST-2005,MERCH-0107,GXBank,DuitNow QR,Kuala Lumpur,223.83,1,1,1,1,2060,36.0,0,Legitimate
TXN-1052,2026-03-10 08:30,8,CUST-2054,MERCH-0106,RHB,FPX Online,Kota Kinabalu,47.17,1,0,0,2,760,10.0,0,Legitimate
TXN-1066,2026-03-10 12:17,12,CUST-2038,MERCH-0141,GXBank,FPX Online,Kuala Lumpur,144.4,3,0,0,1,1081,15.0,0,Legitimate
TXN-1150,2026-03-10 13:19,13,VICT-9004,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,8800.0,7,1,1,8,12,99.0,1,Mule Layering
TXN-1080,2026-03-10 14:16,14,CUST-2094,MERCH-0116,TNG eWallet,DuitNow QR,Pulau Pinang,887.22,1,0,0,1,771,6.0,0,Legitimate
TXN-1010,2026-03-10 14:36,14,CUST-2038,MERCH-0135,TNG eWallet,JomPAY,Shah Alam,121.65,1,0,0,1,1287,6.0,0,Legitimate
TXN-1176,2026-03-10 14:49,14,VICT-9030,MULE-4490,RHB,DuitNow QR,Kota Kinabalu,1850.0,3,0,0,2,52,24.0,1,E-Commerce Mule
TXN-1136,2026-03-10 15:31,15,CUST-2064,MERCH-0103,Maybank,TNG eWallet,Kota Kinabalu,102.24,1,0,0,2,1866,10.0,0,Legitimate
TXN-1173,2026-03-10 17:54,17,VICT-9027,MULE-5504,TNG eWallet,TNG eWallet,Pulau Pinang,2880.0,6,1,1,6,24,99.0,1,Job-Task Scam
TXN-1024,2026-03-10 18:10,18,CUST-2002,MERCH-0162,RHB,DuitNow QR,Ipoh,2295.29,1,0,0,3,1409,19.0,0,Legitimate
TXN-1038,2026-03-10 19:33,19,CUST-2023,MERCH-0133,GXBank,JomPAY,Kota Kinabalu,348.92,1,0,0,1,1754,6.0,0,Legitimate
TXN-1094,2026-03-10 19:41,19,CUST-2033,MERCH-0164,Hong Leong,TNG eWallet,Kuching,25.4,1,0,1,2,312,24.0,0,Legitimate
TXN-1160,2026-03-10 23:53,23,VICT-9014,MULE-7729,CIMB,FPX Online,Shah Alam,8950.0,4,1,1,7,18,98.5,1,APK Phishing Takeover
TXN-1164,2026-03-11 01:56,1,VICT-9018,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,14900.0,4,1,1,7,9,99.0,1,Macau Impersonation
TXN-1011,2026-03-11 07:16,7,CUST-2081,MERCH-0114,Hong Leong,DuitNow QR,Johor Bahru,54.36,1,1,0,2,1442,26.0,0,Legitimate
TXN-1137,2026-03-11 08:39,8,CUST-2020,MERCH-0136,GXBank,DuitNow QR,Shah Alam,231.25,4,0,0,1,1781,19.5,0,Legitimate
TXN-1053,2026-03-11 09:12,9,CUST-2094,MERCH-0105,Hong Leong,TNG eWallet,Ipoh,258.84,1,0,1,2,907,24.0,0,Legitimate
TXN-1095,2026-03-11 11:47,11,CUST-2055,MERCH-0108,TNG eWallet,DuitNow QR,Ipoh,804.27,5,1,0,2,62,49.0,0,Legitimate
TXN-1067,2026-03-11 15:01,15,CUST-2086,MERCH-0142,CIMB,DuitNow Transfer,Shah Alam,39.89,1,0,0,1,1537,6.0,0,Legitimate
TXN-1109,2026-03-11 16:00,16,CUST-2013,MERCH-0144,Public Bank,FPX Online,Ipoh,1309.35,1,0,0,2,1128,10.0,0,Legitimate
TXN-1081,2026-03-11 16:39,16,CUST-2058,MERCH-0142,Hong Leong,TNG eWallet,Johor Bahru,337.63,1,0,0,1,1512,6.0,0,Legitimate
TXN-1123,2026-03-11 17:55,17,CUST-2072,MERCH-0153,Hong Leong,DuitNow Transfer,Ipoh,623.55,1,0,0,1,1891,6.0,0,Legitimate
TXN-1025,2026-03-11 18:49,18,CUST-2004,MERCH-0115,Hong Leong,DuitNow Transfer,Ipoh,6996.81,1,0,0,1,455,10.0,0,Legitimate
TXN-1039,2026-03-11 19:40,19,CUST-2017,MERCH-0128,GXBank,DuitNow QR,Ipoh,16.09,1,0,0,1,1198,6.0,0,Legitimate
TXN-1082,2026-03-12 02:22,2,CUST-2003,MERCH-0138,Hong Leong,JomPAY,Ipoh,235.07,1,0,0,1,1355,14.0,0,Legitimate
TXN-1138,2026-03-12 06:29,6,CUST-2056,MERCH-0161,RHB,TNG eWallet,Kota Kinabalu,527.32,3,0,0,1,351,15.0,0,Legitimate
TXN-1124,2026-03-12 07:16,7,CUST-2001,MERCH-0121,Maybank,DuitNow QR,Ipoh,23.87,1,0,0,1,838,6.0,0,Legitimate
TXN-1054,2026-03-12 08:15,8,CUST-2067,MERCH-0122,Hong Leong,DuitNow Transfer,Kota Kinabalu,1313.88,2,0,0,1,1900,10.5,0,Legitimate
TXN-1151,2026-03-12 10:23,10,VICT-9005,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,9650.0,4,1,1,8,12,99.0,1,Mule Layering
TXN-1177,2026-03-12 10:33,10,VICT-9031,MULE-4490,RHB,DuitNow QR,Kota Kinabalu,2490.0,3,0,0,2,52,24.0,1,E-Commerce Mule
TXN-1096,2026-03-12 11:34,11,CUST-2083,MERCH-0103,RHB,TNG eWallet,Kuching,2554.84,1,0,0,1,1423,6.0,0,Legitimate
TXN-1026,2026-03-12 12:23,12,CUST-2094,MERCH-0110,RHB,DuitNow QR,Kota Kinabalu,453.21,1,0,0,1,339,6.0,0,Legitimate
TXN-1068,2026-03-12 12:38,12,CUST-2089,MERCH-0134,Public Bank,TNG eWallet,Shah Alam,553.65,1,0,0,1,894,6.0,0,Legitimate
TXN-1012,2026-03-12 15:04,15,CUST-2033,MERCH-0154,Maybank,DuitNow Transfer,Kuala Lumpur,431.46,4,1,1,3,67,67.5,0,Legitimate
TXN-1110,2026-03-12 15:58,15,CUST-2078,MERCH-0158,RHB,DuitNow Transfer,Ipoh,18.89,1,0,0,1,426,6.0,0,Legitimate
TXN-1040,2026-03-12 19:31,19,CUST-2070,MERCH-0125,CIMB,JomPAY,Kota Kinabalu,76.78,2,0,0,1,1607,10.5,0,Legitimate
TXN-1174,2026-03-12 20:51,20,VICT-9028,MULE-5504,TNG eWallet,TNG eWallet,Pulau Pinang,4850.0,5,0,1,6,24,93.0,1,Job-Task Scam
TXN-1161,2026-03-12 22:41,22,VICT-9015,MULE-7729,CIMB,FPX Online,Shah Alam,9890.0,8,1,1,7,18,99.0,1,APK Phishing Takeover
TXN-1155,2026-03-12 23:08,23,VICT-9009,MULE-7729,CIMB,FPX Online,Shah Alam,9980.0,4,1,1,7,18,99.0,1,APK Phishing Takeover
TXN-1165,2026-03-13 01:14,1,VICT-9019,MULE-6615,Public Bank,DuitNow Transfer,Johor Bahru,9950.0,7,1,0,7,9,99.0,1,Macau Impersonation
TXN-1097,2026-03-13 06:38,6,CUST-2016,MERCH-0134,Maybank,FPX Online,Pulau Pinang,21.46,1,0,0,1,848,6.0,0,Legitimate
TXN-1083,2026-03-13 06:49,6,CUST-2008,MERCH-0110,CIMB,FPX Online,Kuala Lumpur,126.16,1,0,0,1,567,6.0,0,Legitimate
TXN-1139,2026-03-13 08:18,8,CUST-2083,MERCH-0151,RHB,FPX Online,Kuching,73.72,6,1,0,2,46,53.0,0,Legitimate
TXN-1069,2026-03-13 08:19,8,CUST-2049,MERCH-0164,TNG eWallet,DuitNow Transfer,Kota Kinabalu,26.21,1,0,0,1,1031,6.0,0,Legitimate
TXN-1125,2026-03-13 08:23,8,CUST-2066,MERCH-0128,Public Bank,DuitNow Transfer,Kota Kinabalu,1117.83,1,0,0,1,359,6.0,0,Legitimate
TXN-1013,2026-03-13 09:19,9,CUST-2081,MERCH-0105,RHB,DuitNow QR,Kota Kinabalu,76.86,1,0,0,1,1363,6.0,0,Legitimate
TXN-1027,2026-03-13 10:07,10,CUST-2075,MERCH-0145,Maybank,DuitNow Transfer,Ipoh,390.95,1,0,0,1,1053,6.0,0,Legitimate
TXN-1055,2026-03-13 11:13,11,CUST-2052,MERCH-0101,CIMB,FPX Online,Kuala Lumpur,155.47,1,0,0,2,971,10.0,0,Legitimate
TXN-1111,2026-03-13 11:31,11,CUST-2025,MERCH-0126,RHB,DuitNow Transfer,Ipoh,217.33,2,0,0,1,1624,10.5,0,Legitimate
TXN-1041,2026-03-13 17:09,17,CUST-2036,MERCH-0139,GXBank,FPX Online,Shah Alam,713.13,2,0,0,1,190,10.5,0,Legitimate
TXN-1156,2026-03-14 00:42,0,VICT-9010,MULE-7729,CIMB,FPX Online,Shah Alam,9910.0,5,1,1,7,18,99.0,1,APK Phishing Takeover
TXN-1126,2026-03-14 02:33,2,CUST-2017,MERCH-0115,TNG eWallet,FPX Online,Shah Alam,22.14,1,0,0,1,1757,14.0,0,Legitimate
TXN-1112,2026-03-14 08:31,8,CUST-2077,MERCH-0114,Public Bank,TNG eWallet,Kuala Lumpur,310.08,1,0,0,1,1315,6.0,0,Legitimate
TXN-1098,2026-03-14 09:13,9,CUST-2045,MERCH-0123,RHB,FPX Online,Ipoh,221.34,3,1,1,3,1092,58.0,0,Legitimate
TXN-1014,2026-03-14 09:29,9,CUST-2050,MERCH-0138,GXBank,DuitNow QR,Kuala Lumpur,167.59,1,0,0,3,635,19.0,0,Legitimate
TXN-1070,2026-03-14 10:02,10,CUST-2069,MERCH-0137,GXBank,JomPAY,Kota Kinabalu,451.38,1,0,0,1,1926,6.0,0,Legitimate
TXN-1042,2026-03-14 10:34,10,CUST-2083,MERCH-0163,Hong Leong,DuitNow Transfer,Johor Bahru,812.8,4,1,1,2,44,58.5,0,Legitimate
TXN-1056,2026-03-14 10:51,10,CUST-2081,MERCH-0115,RHB,JomPAY,Kuching,92.66,1,0,0,1,1567,6.0,0,Legitimate
TXN-1140,2026-03-14 11:11,11,CUST-2056,MERCH-0151,Hong Leong,TNG eWallet,Kota Kinabalu,59.21,1,0,0,1,1613,6.0,0,Legitimate
TXN-1169,2026-03-14 13:29,13,VICT-9023,MULE-5504,TNG eWallet,TNG eWallet,Pulau Pinang,4880.0,3,0,0,2,24,44.0,1,Job-Task Scam
TXN-1152,2026-03-14 14:59,14,VICT-9006,MULE-8841,Maybank,DuitNow Transfer,Kuala Lumpur,4950.0,7,1,1,8,12,99.0,1,Mule Layering
TXN-1084,2026-03-14 17:59,17,CUST-2038,MERCH-0117,Maybank,TNG eWallet,Shah Alam,2618.82,1,0,0,1,231,6.0,0,Legitimate
TXN-1178,2026-03-14 20:13,20,VICT-9032,MULE-4490,RHB,DuitNow QR,Kota Kinabalu,4820.0,6,1,0,6,52,93.0,1,E-Commerce Mule
TXN-1028,2026-03-14 22:51,22,CUST-2042,MERCH-0164,RHB,DuitNow QR,Shah Alam,731.2,5,1,1,2,39,63.0,0,Legitimate`;

const STR_COLS = new Set(["tx_id", "timestamp", "sender_acct", "receiver_acct", "bank", "rail", "city", "scam_type"]);

export const TX_DATA = (() => {
  const lines = RAW_CSV.trim().split(/\r?\n/);
  const headers = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const vals = line.split(",");
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = STR_COLS.has(h) ? vals[i] : Number(vals[i]);
    });
    return obj;
  });
})();

export const APP_STATE = {
  frozenAccounts: new Set(),
  listeners: [],
  onChange(fn) {
    this.listeners.push(fn);
  },
  notify() {
    for (const fn of this.listeners) fn();
  },
  freezeAccount(acct) {
    if (!acct) return false;
    const isNew = !this.frozenAccounts.has(acct);
    this.frozenAccounts.add(acct);
    this.notify();
    return isNew;
  },
  getFrozenExposure() {
    let rm = 0;
    for (const r of TX_DATA) {
      if (this.frozenAccounts.has(r.receiver_acct)) rm += r.amount_rm;
    }
    return rm;
  },
};

export function scoreTransaction({ amount, velocity, newDevice, ipMismatch, fanIn, hour, acctAge }) {
  let score = 6.0;
  const fanPts = fanIn >= 6 ? 30 : fanIn >= 4 ? 22 : fanIn >= 3 ? 13 : fanIn === 2 ? 4 : 0;
  const velPts = Math.min(22, Math.max(0, velocity - 1) * 4.5);
  const devPts = newDevice ? 16 : 0;
  const ipPts = ipMismatch ? 14 : 0;
  const amtPts =
    (amount >= 9400 && amount <= 9999) || (amount >= 4750 && amount <= 4999)
      ? 14
      : amount >= 8000
      ? 8
      : amount >= 3500
      ? 4
      : 0;
  const hrPts = hour >= 0 && hour <= 4 ? 8 : 0;
  const agePts = acctAge <= 30 ? 11 : acctAge <= 90 ? 5 : 0;

  score = Math.round(Math.min(99, Math.max(1, score + fanPts + velPts + devPts + ipPts + amtPts + hrPts + agePts)) * 10) / 10;
  const decision =
    score >= 75
      ? "AUTO-BLOCK & NSRC 997 ESCALATION"
      : score >= 50
      ? "STEP-UP BIOMETRIC / CALL-BACK"
      : "APPROVE (LOW RISK)";

  return {
    risk_score: score,
    decision,
    drivers: [
      { label: "Mule Fan-In", pts: fanPts, max: 30 },
      { label: "1h Velocity", pts: velPts, max: 22 },
      { label: "New Device", pts: devPts, max: 16 },
      { label: "VPN / IP Geo", pts: ipPts, max: 14 },
      { label: "RM5k/10k Structuring", pts: amtPts, max: 14 },
      { label: "Fresh Account", pts: agePts, max: 11 },
      { label: "Odd Hour (12–4am)", pts: hrPts, max: 8 },
    ],
  };
}

export function detectMuleRings() {
  const map = new Map();
  for (const r of TX_DATA) {
    if (!map.has(r.receiver_acct)) map.set(r.receiver_acct, []);
    map.get(r.receiver_acct).push(r);
  }
  const rings = [];
  for (const [acct, txs] of map.entries()) {
    const senders = [...new Set(txs.map((t) => t.sender_acct))].sort();
    if (senders.length < 3 && !acct.startsWith("MULE-")) continue;
    const totalRm = txs.reduce((s, t) => s + t.amount_rm, 0);
    const avgRisk = txs.reduce((s, t) => s + t.risk_score, 0) / txs.length;
    const fraudN = txs.reduce((s, t) => s + t.is_fraud, 0);
    if (avgRisk < 45 && fraudN === 0) continue;
    rings.push({
      mule_account: acct,
      bank: txs[0].bank,
      rail: txs[0].rail,
      city: txs[0].city,
      scam_type: txs[0].scam_type,
      unique_senders: senders.length,
      senders,
      tx_count: txs.length,
      total_rm: Number(totalRm.toFixed(2)),
      avg_risk_score: Number(avgRisk.toFixed(1)),
      acct_age_days: Math.min(...txs.map((t) => t.account_age_days)),
    });
  }
  rings.sort((a, b) => b.total_rm - a.total_rm);
  return {
    ring_count: rings.length,
    total_ring_exposure_rm: Number(rings.reduce((s, r) => s + r.total_rm, 0).toFixed(2)),
    rings,
  };
}

function leadingDigit(val) {
  const s = Math.abs(val).toFixed(2).replace(/^0+/, "").replace(/^\./, "");
  for (const ch of s) {
    if (ch >= "1" && ch <= "9") return Number(ch);
  }
  return 1;
}

export function computeBenford() {
  const expected = {};
  for (let d = 1; d <= 9; d++) expected[d] = Math.log10(1 + 1 / d);

  function stats(subset) {
    const n = Math.max(1, subset.length);
    const counts = Array(10).fill(0);
    for (const r of subset) counts[leadingDigit(r.amount_rm)]++;
    let chiSq = 0, mad = 0;
    const digits = [];
    for (let d = 1; d <= 9; d++) {
      const obsP = counts[d] / n;
      const expP = expected[d];
      const expC = expP * n;
      chiSq += ((counts[d] - expC) ** 2) / Math.max(1e-9, expC);
      mad += Math.abs(obsP - expP);
      digits.push({
        digit: d,
        count: counts[d],
        observed_pct: Number((obsP * 100).toFixed(2)),
        expected_pct: Number((expP * 100).toFixed(2)),
      });
    }
    mad /= 9;
    const conformity = mad < 0.012 ? "Close Conformity" : mad < 0.015 ? "Acceptable Conformity" : "Non-Conforming Alert";
    return { n: subset.length, chi_square: Number(chiSq.toFixed(2)), mad: Number(mad.toFixed(4)), conformity, digits };
  }

  return {
    all: stats(TX_DATA),
    legit: stats(TX_DATA.filter((r) => r.is_fraud === 0)),
    fraud: stats(TX_DATA.filter((r) => r.is_fraud === 1)),
  };
}

export function evaluateThreshold(threshold, fpCostRm = 450) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  let rmPrevented = 0, rmMissed = 0, rmTotalFraud = 0;
  for (const r of TX_DATA) {
    const isF = r.is_fraud === 1;
    const pred = r.risk_score >= threshold;
    if (isF) rmTotalFraud += r.amount_rm;
    if (pred && isF) { tp++; rmPrevented += r.amount_rm; }
    else if (pred && !isF) fp++;
    else if (!pred && isF) { fn++; rmMissed += r.amount_rm; }
    else tn++;
  }
  const precision = tp / Math.max(1, tp + fp);
  const recall = tp / Math.max(1, tp + fn);
  const f1 = (2 * precision * recall) / Math.max(1e-9, precision + recall);
  const fpr = fp / Math.max(1, fp + tn);
  const fpCost = fp * fpCostRm;
  return {
    threshold,
    tp, fp, tn, fn,
    precision_pct: Number((precision * 100).toFixed(1)),
    recall_pct: Number((recall * 100).toFixed(1)),
    f1_pct: Number((f1 * 100).toFixed(1)),
    fpr_pct: Number((fpr * 100).toFixed(1)),
    rm_total_fraud: Number(rmTotalFraud.toFixed(2)),
    rm_prevented: Number(rmPrevented.toFixed(2)),
    rm_missed: Number(rmMissed.toFixed(2)),
    fp_cost_rm: Number(fpCost.toFixed(2)),
    net_rm_saved: Number((rmPrevented - fpCost).toFixed(2)),
  };
}

export function buildCurves(fpCostRm = 450) {
  const roc = [];
  const pr = [];
  let best = null;
  for (let th = 100; th >= 0; th -= 2) {
    const ev = evaluateThreshold(th, fpCostRm);
    const tpr = ev.recall_pct / 100;
    const fpr = ev.fpr_pct / 100;
    const prec = ev.tp + ev.fp > 0 ? ev.precision_pct / 100 : 1.0;
    roc.push({ threshold: th, fpr, tpr });
    pr.push({ threshold: th, recall: tpr, precision: prec });
    if (!best || ev.net_rm_saved > best.net_rm_saved) best = ev;
  }
  const rocS = [...roc].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
  let rocAuc = 0;
  for (let i = 1; i < rocS.length; i++) {
    rocAuc += (rocS[i].fpr - rocS[i - 1].fpr) * 0.5 * (rocS[i].tpr + rocS[i - 1].tpr);
  }
  const prS = [...pr].sort((a, b) => a.recall - b.recall);
  let prAuc = 0;
  for (let i = 1; i < prS.length; i++) {
    prAuc += (prS[i].recall - prS[i - 1].recall) * 0.5 * (prS[i].precision + prS[i - 1].precision);
  }
  return {
    roc_auc: Number(rocAuc.toFixed(4)),
    pr_auc: Number(prAuc.toFixed(4)),
    optimal_threshold: best.threshold,
    optimal_net_rm: best.net_rm_saved,
    roc,
    pr,
  };
}
