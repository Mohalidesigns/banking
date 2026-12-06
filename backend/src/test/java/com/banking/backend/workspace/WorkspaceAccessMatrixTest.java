package com.banking.backend.workspace;

import com.banking.backend.support.AccessMatrixSupport;
import org.junit.jupiter.api.Test;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Matrix for the regulator workspace (work queue, dashboard, search). Work-queue items have no state
 * machine (any listed status may follow any other), so the 409 case here is the optimistic-lock
 * conflict covered in ReferenceAndLockingTest rather than a status guard.
 */
class WorkspaceAccessMatrixTest extends AccessMatrixSupport {

    // Seeded "Pending" item; the test re-applies Pending so the shared seed is unchanged.
    private static final String PENDING_ITEM = "00000010-0002-4002-a010-000000000002";

    @Test
    void workQueueStatusUpdatesFollowTheMatrix() throws Exception {
        String url = "/api/v1/work-queue/" + PENDING_ITEM + "/status";
        String same = "{\"status\":\"Pending\",\"note\":\"Closure validation pending\"}";

        postJson(regulator("aisha.yusuf"), url, same).andExpect(status().isForbidden());
        postJson(meridianAdmin(), url, same).andExpect(status().isForbidden());
        postJson(regulator("nkechi.balogun"), url, "{\"status\":\"Banana\"}").andExpect(status().isBadRequest());
        postJson(regulator("nkechi.balogun"), url, "{\"note\":\"no status\"}").andExpect(status().isBadRequest());
        postJson(regulator("nkechi.balogun"), url, same)
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Pending"));
    }

    @Test
    void dashboardSearchAndQueueAreRegulatorOnly() throws Exception {
        String portal = northstarSubmitter();
        getAs(portal, "/api/v1/work-queue").andExpect(status().isForbidden());
        getAs(portal, "/api/v1/dashboard/summary").andExpect(forbiddenOrNotFound());
        getAs(portal, "/api/v1/search?q=meridian").andExpect(status().isForbidden());

        String reader = regulator("femi.olatunji");
        getAs(reader, "/api/v1/search?q=meridian")
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].title").isNotEmpty());
        getAs(reader, "/api/v1/search?q=%25").andExpect(status().isOk());
        getAs(reader, "/api/v1/work-queue").andExpect(status().isOk()).andExpect(jsonPath("$").isArray());
    }
}
