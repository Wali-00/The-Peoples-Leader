package com.peoplesleader;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Checks the whole API: create player, save, overwrite, list, load, delete. */
@SpringBootTest
@AutoConfigureMockMvc
class ApiTest {

    @Autowired MockMvc mvc;

    private static final String SAVE = """
        {"name":"Gram","chapter":1,"mission":%d,
         "player":{"x":1.5,"y":0,"z":-2,"rotY":3.14}}""";

    @Test
    void fullSaveLoadFlow() throws Exception {
        mvc.perform(post("/api/players").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"Tanvir\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(1))
            .andExpect(jsonPath("$.username").value("tanvir"));

        // same username again = same player (login)
        mvc.perform(post("/api/players").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"tanvir\"}"))
            .andExpect(jsonPath("$.id").value(1));

        mvc.perform(post("/api/players/1/saves").contentType(MediaType.APPLICATION_JSON)
                .content(SAVE.formatted(1)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Gram"))
            .andExpect(jsonPath("$.player.rotY").value(3.14))
            .andExpect(jsonPath("$.savedAt").isString());

        // same name = overwrite, still one save
        mvc.perform(post("/api/players/1/saves").contentType(MediaType.APPLICATION_JSON)
                .content(SAVE.formatted(2)))
            .andExpect(jsonPath("$.mission").value(2));

        mvc.perform(get("/api/players/1/saves"))
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].mission").value(2));

        String id = "1";
        mvc.perform(get("/api/players/1/saves/" + id)).andExpect(status().isOk());
        mvc.perform(delete("/api/players/1/saves/" + id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/players/1/saves/" + id)).andExpect(status().isNotFound());
    }

    @Test
    void statusIsOk() throws Exception {
        mvc.perform(get("/api/status")).andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void rejectsBadInput() throws Exception {
        mvc.perform(post("/api/players").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"a b\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/players/999")).andExpect(status().isNotFound());
    }

    @Test
    void allowsGameOrigin() throws Exception {
        mvc.perform(options("/api/players")
                .header("Origin", "http://localhost:5173")
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }
}
