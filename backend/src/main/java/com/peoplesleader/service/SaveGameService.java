package com.peoplesleader.service;

import com.peoplesleader.dto.SaveRequest;
import com.peoplesleader.dto.SaveResponse;
import java.util.List;

/** What the app can do with save games. */
public interface SaveGameService {
    List<SaveResponse> list(Long playerId);
    SaveResponse get(Long playerId, Long saveId);
    /** Saves under a name; the same name again overwrites the old save. */
    SaveResponse save(Long playerId, SaveRequest request);
    void delete(Long playerId, Long saveId);
}
