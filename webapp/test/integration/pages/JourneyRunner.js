sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"zfipaygrp/test/integration/pages/UploadList.gen",
	"zfipaygrp/test/integration/pages/UploadObjectPage.gen",
	"zfipaygrp/test/integration/pages/PreviewRowObjectPage.gen"
], function (JourneyRunner, UploadListGenerated, UploadObjectPageGenerated, PreviewRowObjectPageGenerated) {
    'use strict';

    const runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('zfipaygrp') + '/test/flp.html#app-preview',
        pages: {
			onTheUploadListGenerated: UploadListGenerated,
			onTheUploadObjectPageGenerated: UploadObjectPageGenerated,
			onThePreviewRowObjectPageGenerated: PreviewRowObjectPageGenerated
        },
        async: true
    });

    return runner;
});

